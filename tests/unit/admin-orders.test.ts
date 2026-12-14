import { writeFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { addBusinessDays } from "@/lib/dates";
import { checkoutInputSchema } from "@/lib/schemas/order";
import { seedProducts } from "@/seed/products";
import { applyAdminAction } from "@/server/admin/orders";
import { createOrder, submitPayment } from "@/server/orders";
import { generateReceiptPdf } from "@/server/receipts/generate";
import { createMemoryRepositories, resetMemoryStore } from "@/server/repositories/memory";
import { WaMeLinkSender } from "@/server/whatsapp/sender";

const repos = createMemoryRepositories();
const admin = { id: "admin-1", email: "a@example.com", name: "Admin" };
const now = new Date("2026-11-27T06:00:00Z"); // Friday in IST
const big = seedProducts.find((p) => p.slug === "chanderi-silk-festive-kurta-set")!;
const variant = big.variants.find((v) => v.stock >= 2)!;

async function placeAndPay(qty = 2, couponCode?: string) {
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
      items: [{ productId: big.id, variantSku: variant.sku, qty }],
      couponCode,
    }),
    { repos, now },
  );
  if (!r.ok) throw new Error(r.message);
  await submitPayment(r.value.orderId, "412345678901", undefined, { repos, now });
  return r.value;
}

const stockOf = async () =>
  (await repos.products.getById(big.id, { includeHidden: true }))!.variants.find(
    (v) => v.sku === variant.sku,
  )!.stock;

beforeEach(() => resetMemoryStore());

describe("addBusinessDays", () => {
  it("skips Sundays on the IST calendar", () => {
    // Fri 27 Nov + 2 business days → Sat 28, (Sun skipped), Mon 30
    expect(addBusinessDays(new Date("2026-11-27T06:00:00Z"), 2).slice(0, 10)).toBe("2026-11-30");
  });
});

describe("applyAdminAction", () => {
  it("mark paid: decrements stock, uses the coupon, sets dates, attaches a receipt and logs", async () => {
    const order = await placeAndPay(2, "WELCOME10");
    const before = await stockOf();
    const r = await applyAdminAction(admin, order.id, { type: "mark_paid" }, { repos, now });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.order.status).toBe("paid");
    expect(r.order.paidAt).toBe(now.toISOString());
    expect(r.order.estimatedDeliveryAt).toBeTruthy();
    expect(r.order.receiptFileId).toBeTruthy();
    expect(await stockOf()).toBe(before - 2);
    expect((await repos.coupons.getByCode("WELCOME10"))!.usedCount).toBe(1);
    expect(r.order.statusHistory.at(-1)).toMatchObject({ status: "paid", by: "admin-1" });
    const log = await repos.auditLog.list({ entityId: order.orderId });
    expect(log[0]).toMatchObject({
      adminId: "admin-1",
      action: "mark_paid",
      before: { status: "payment_submitted" },
    });
    const pdf = await repos.files.get("receipts", r.order.receiptFileId!);
    expect(pdf?.mimeType).toBe("application/pdf");
  });

  it("never blocks a verified payment on stock — clamps and warns", async () => {
    const order = await placeAndPay(2);
    await repos.products.adjustStock([
      { productId: big.id, sku: variant.sku, delta: -(await stockOf()) + 1 },
    ]);
    const r = await applyAdminAction(admin, order.id, { type: "mark_paid" }, { repos, now });
    expect(r.ok && r.order.status).toBe("paid");
    expect(r.ok && r.warnings.join(" ")).toMatch(/check inventory/);
    expect(await stockOf()).toBe(0);
  });

  it("enforces transitions and required fields", async () => {
    const order = await placeAndPay();
    expect(
      await applyAdminAction(admin, order.id, { type: "mark_delivered" }, { repos, now }),
    ).toMatchObject({ ok: false });
    await applyAdminAction(admin, order.id, { type: "mark_paid" }, { repos, now });
    expect(
      await applyAdminAction(
        admin,
        order.id,
        { type: "mark_shipped", courier: "", trackingNumber: "" },
        { repos, now },
      ),
    ).toMatchObject({ ok: false, message: expect.stringMatching(/required/) });
    const shipped = await applyAdminAction(
      admin,
      order.id,
      { type: "mark_shipped", courier: "Delhivery", trackingNumber: "DL123" },
      { repos, now },
    );
    expect(shipped.ok && shipped.order).toMatchObject({
      status: "shipped",
      courier: "Delhivery",
      trackingNumber: "DL123",
    });
    expect(
      await applyAdminAction(admin, order.id, { type: "cancel", reason: "test" }, { repos, now }),
    ).toMatchObject({ ok: false });
  });

  it("cancelling a paid order restores stock and reminds about the refund", async () => {
    const order = await placeAndPay(2);
    const before = await stockOf();
    await applyAdminAction(admin, order.id, { type: "mark_paid" }, { repos, now });
    const r = await applyAdminAction(
      admin,
      order.id,
      { type: "cancel", reason: "Customer request" },
      { repos, now },
    );
    expect(r.ok && r.order.status).toBe("cancelled");
    expect(r.ok && r.warnings.join(" ")).toMatch(/refund/);
    expect(await stockOf()).toBe(before);
  });
});

describe("receipt & WhatsApp sender", () => {
  it("renders a PDF receipt with rupee amounts", async () => {
    const order = await placeAndPay(2, "WELCOME10");
    const r = await applyAdminAction(admin, order.id, { type: "mark_paid" }, { repos, now });
    if (!r.ok) throw new Error("setup");
    const pdf = await generateReceiptPdf(r.order, now);
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(5_000);
    if (process.env.RECEIPT_SAMPLE_PATH) writeFileSync(process.env.RECEIPT_SAMPLE_PATH, pdf);
  });

  it("wa.me sender targets the customer's number with the receipt link", async () => {
    const order = await placeAndPay();
    const r = await applyAdminAction(admin, order.id, { type: "mark_paid" }, { repos, now });
    if (!r.ok) throw new Error("setup");
    const res = await new WaMeLinkSender().sendReceipt(r.order);
    expect(res.kind).toBe("link");
    if (res.kind !== "link") return;
    expect(res.url.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    expect(res.message).toContain(order.orderId);
    expect(res.message).toContain(`/order/${order.orderId}`);
  });
});
