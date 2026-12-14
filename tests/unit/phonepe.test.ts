import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { checkoutInputSchema } from "@/lib/schemas/order";
import { seedProducts } from "@/seed/products";
import { createOrder, submitPayment, whatsappConfirmationFor } from "@/server/orders";
import {
  createPayment,
  getAccessToken,
  parseOrderStatus,
  resetPhonePeTokenCache,
  verifyWebhookAuthorization,
  type PhonePeConfig,
} from "@/server/payments/phonepe";
import {
  merchantOrderIdFor,
  orderIdFromMerchantOrderId,
  startPhonePePayment,
  syncPhonePePayment,
} from "@/server/payments/phonepe-orders";
import { createMemoryRepositories, resetMemoryStore } from "@/server/repositories/memory";

const config: PhonePeConfig = {
  env: "sandbox",
  clientId: "TEST_CLIENT",
  clientSecret: "test-secret",
  clientVersion: "1",
  webhookUsername: "hookuser",
  webhookPassword: "hookpass",
};

type Call = { url: string; init: RequestInit };

/** Minimal fake PhonePe: token, create payment, order status (state/amount set per test). */
function fakePhonePe(
  status: { state: string; amount?: number; utr?: string } = { state: "PENDING" },
) {
  const calls: Call[] = [];
  const f = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(input);
    calls.push({ url, init });
    const reply = (body: unknown, s = 200) =>
      new Response(JSON.stringify(body), {
        status: s,
        headers: { "content-type": "application/json" },
      });
    if (url.endsWith("/v1/oauth/token"))
      return reply({ access_token: "tok-1", token_type: "O-Bearer", expires_at: 4102444800 });
    if (url.endsWith("/checkout/v2/pay"))
      return reply({
        orderId: "OMO123",
        state: "PENDING",
        expireAt: 1,
        redirectUrl: "https://mercury-uat.phonepe.com/transact/uat_v2?token=abc",
      });
    if (url.includes("/checkout/v2/order/"))
      return reply({
        orderId: "OMO123",
        state: status.state,
        amount: status.amount,
        paymentDetails: [
          {
            transactionId: "OM-TXN-1",
            paymentMode: "UPI_INTENT",
            state: status.state,
            amount: status.amount,
            rail: { type: "UPI", utr: status.utr },
          },
        ],
      });
    return reply({ code: "NOT_FOUND" }, 404);
  }) as typeof fetch;
  return { fetch: f, calls };
}

const repos = createMemoryRepositories();
const now = new Date("2026-12-01T06:00:00Z");
const product = seedProducts.find((p) => p.slug === "chanderi-silk-festive-kurta-set")!;
const variant = product.variants.find((v) => v.stock >= 2)!;

async function placeOrder() {
  const r = await createOrder(
    checkoutInputSchema.parse({
      customer: {
        name: "Asha Patel",
        phone: "9876543210",
        address: "12 MG Road, Navrangpura",
        pincode: "380009",
        city: "Ahmedabad",
        state: "Gujarat",
      },
      items: [{ productId: product.id, variantSku: variant.sku, qty: 2 }],
    }),
    { repos, now },
  );
  if (!r.ok) throw new Error(r.message);
  return r.value;
}

const stockOf = async () =>
  (await repos.products.getById(product.id, { includeHidden: true }))!.variants.find(
    (v) => v.sku === variant.sku,
  )!.stock;

beforeEach(() => {
  resetMemoryStore();
  resetPhonePeTokenCache();
});

describe("PhonePe client", () => {
  it("fetches an OAuth token once and reuses it", async () => {
    const pp = fakePhonePe();
    expect(await getAccessToken({ config, fetch: pp.fetch })).toBe("tok-1");
    expect(await getAccessToken({ config, fetch: pp.fetch })).toBe("tok-1");
    expect(pp.calls.filter((c) => c.url.endsWith("/oauth/token"))).toHaveLength(1);
    const body = String(pp.calls[0]!.init.body);
    expect(body).toContain("grant_type=client_credentials");
    expect(body).toContain("client_id=TEST_CLIENT");
  });

  it("creates a UPI-only sandbox payment with the O-Bearer token", async () => {
    const pp = fakePhonePe();
    const r = await createPayment(
      { merchantOrderId: "VBR-20261201-001_abc", amountPaise: 99800, redirectUrl: "https://x/y" },
      { config, fetch: pp.fetch },
    );
    expect(r.checkoutUrl).toMatch(/^https:\/\/mercury-uat\.phonepe\.com\//);
    const pay = pp.calls.find((c) => c.url.endsWith("/checkout/v2/pay"))!;
    expect(pay.url).toBe("https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay");
    expect((pay.init.headers as Record<string, string>).Authorization).toBe("O-Bearer tok-1");
    const sent = JSON.parse(String(pay.init.body));
    expect(sent).toMatchObject({
      merchantOrderId: "VBR-20261201-001_abc",
      amount: 99800,
      paymentFlow: {
        type: "PG_CHECKOUT",
        merchantUrls: { redirectUrl: "https://x/y" },
        paymentModeConfig: { version: "V2", enabledPaymentModes: [{ type: "UPI" }] },
      },
    });
    expect(sent.paymentFlow.paymentModeConfig.enabledPaymentModes).toHaveLength(1);
  });

  it("rejects amounts under ₹1 and bad merchant order IDs", async () => {
    const pp = fakePhonePe();
    await expect(
      createPayment(
        { merchantOrderId: "ok_1", amountPaise: 50, redirectUrl: "https://x" },
        { config, fetch: pp.fetch },
      ),
    ).rejects.toThrow();
    await expect(
      createPayment(
        { merchantOrderId: "bad id!", amountPaise: 500, redirectUrl: "https://x" },
        { config, fetch: pp.fetch },
      ),
    ).rejects.toThrow();
  });

  it("parses status, preferring the completed attempt's UTR", () => {
    const s = parseOrderStatus({
      state: "COMPLETED",
      amount: 1000,
      paymentDetails: [
        { transactionId: "T1", state: "FAILED", rail: { utr: "111111111111" } },
        {
          transactionId: "T2",
          state: "COMPLETED",
          paymentMode: "UPI_QR",
          rail: { utr: "222222222222" },
        },
      ],
    });
    expect(s).toMatchObject({
      state: "COMPLETED",
      amountPaise: 1000,
      transactionId: "T2",
      utr: "222222222222",
    });
    expect(() => parseOrderStatus({ state: "WEIRD" })).toThrow();
  });

  it("verifies the webhook Authorization header (SHA256 of username:password)", () => {
    const hex = createHash("sha256").update("hookuser:hookpass").digest("hex");
    expect(verifyWebhookAuthorization(hex, { config })).toBe(true);
    expect(verifyWebhookAuthorization(hex.toUpperCase(), { config })).toBe(true);
    expect(verifyWebhookAuthorization(`SHA256 ${hex}`, { config })).toBe(true);
    expect(verifyWebhookAuthorization("deadbeef", { config })).toBe(false);
    expect(verifyWebhookAuthorization(null, { config })).toBe(false);
    expect(
      verifyWebhookAuthorization(hex, { config: { ...config, webhookPassword: undefined } }),
    ).toBe(false);
  });
});

describe("merchant order IDs", () => {
  it("round-trips our Order ID and rejects foreign IDs", () => {
    const m = merchantOrderIdFor("VBR-20261201-001", now);
    expect(m.startsWith("VBR-20261201-001_")).toBe(true);
    expect(m.length).toBeLessThanOrEqual(63);
    expect(orderIdFromMerchantOrderId(m)).toBe("VBR-20261201-001");
    expect(orderIdFromMerchantOrderId("TX123")).toBeNull();
    expect(orderIdFromMerchantOrderId("../etc")).toBeNull();
  });
});

describe("PhonePe order flow", () => {
  it("start → completed → order marked paid once (stock, receipt, method, history)", async () => {
    const order = await placeOrder();
    const before = await stockOf();
    const pp = fakePhonePe({ state: "COMPLETED", amount: order.totalPaise, utr: "512345678901" });
    const deps = { repos, now, phonepe: { config, fetch: pp.fetch } };

    const start = await startPhonePePayment(order.orderId, deps);
    expect(start).toMatchObject({ ok: true });
    const attempt = (await repos.orders.getByOrderId(order.orderId))!.pgMerchantOrderId!;
    expect(attempt).toMatch(/^VBR-\d{8}-\d{3}_/);

    const first = await syncPhonePePayment(attempt, deps);
    expect(first.markedPaid).toBe(true);
    expect(first.order).toMatchObject({
      status: "paid",
      paymentMethod: "phonepe",
      pgTransactionId: "OM-TXN-1",
      utr: "512345678901",
    });
    expect(first.order!.receiptFileId).toBeTruthy();
    expect(first.order!.statusHistory.at(-1)).toMatchObject({
      status: "paid",
      by: "system:phonepe",
    });
    expect(await stockOf()).toBe(before - 2);

    // Webhook + return redirect both arriving: second sync must not touch stock again.
    const second = await syncPhonePePayment(attempt, deps);
    expect(second.markedPaid).toBe(false);
    expect(await stockOf()).toBe(before - 2);

    // Customer acknowledgement message for WhatsApp.
    const ack = whatsappConfirmationFor(second.order!)!;
    expect(ack.message).toContain("confirmed automatically");
    expect(ack.message).toContain("512345678901");
  });

  it("never auto-confirms a different amount", async () => {
    const order = await placeOrder();
    const pp = fakePhonePe({ state: "COMPLETED", amount: order.totalPaise - 100 });
    const deps = { repos, now, phonepe: { config, fetch: pp.fetch } };
    await startPhonePePayment(order.orderId, deps);
    const attempt = (await repos.orders.getByOrderId(order.orderId))!.pgMerchantOrderId!;
    const r = await syncPhonePePayment(attempt, deps);
    expect(r.markedPaid).toBe(false);
    expect(r.order!.status).toBe("pending_payment");
    const log = await repos.auditLog.list({ entityId: order.orderId });
    expect(log.some((l) => l.action === "gateway_amount_mismatch")).toBe(true);
  });

  it("leaves pending/failed payments unpaid", async () => {
    const order = await placeOrder();
    for (const state of ["PENDING", "FAILED"]) {
      const pp = fakePhonePe({ state, amount: order.totalPaise });
      const deps = { repos, now, phonepe: { config, fetch: pp.fetch } };
      await startPhonePePayment(order.orderId, deps);
      const attempt = (await repos.orders.getByOrderId(order.orderId))!.pgMerchantOrderId!;
      const r = await syncPhonePePayment(attempt, deps);
      expect(r).toMatchObject({ gatewayState: state, markedPaid: false });
      expect(r.order!.status).toBe("pending_payment");
    }
  });

  it("won't start a gateway payment once a manual UTR was submitted", async () => {
    const order = await placeOrder();
    await submitPayment(order.orderId, "412345678901", undefined, { repos, now });
    const pp = fakePhonePe();
    const r = await startPhonePePayment(order.orderId, {
      repos,
      now,
      phonepe: { config, fetch: pp.fetch },
    });
    expect(r).toMatchObject({ ok: false, code: "not_payable" });
  });
});
