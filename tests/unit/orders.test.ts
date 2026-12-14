import { beforeEach, describe, expect, it } from "vitest";
import { detectImageType } from "@/lib/image-validation";
import { checkoutInputSchema, type CheckoutInput } from "@/lib/schemas/order";
import { sellingPrice } from "@/lib/schemas/product";
import { seedProducts } from "@/seed/products";
import { createMemoryRepositories, resetMemoryStore } from "@/server/repositories/memory";
import { createOrder, lookupOrder, submitPayment, toCustomerView } from "@/server/orders";

const repos = createMemoryRepositories();
const now = new Date("2026-11-29T06:00:00Z");
const kurti = seedProducts[0]!;
const inStock = kurti.variants.find((v) => v.stock >= 2)!;

function input(overrides: Partial<CheckoutInput> = {}): CheckoutInput {
  return checkoutInputSchema.parse({
    customer: {
      name: "Asha Patel",
      phone: "+91 98765 43210",
      address: "12 MG Road, Navrangpura",
      pincode: "380009",
      city: "Ahmedabad",
      state: "Gujarat",
    },
    items: [{ productId: kurti.id, variantSku: inStock.sku, qty: 2 }],
    ...overrides,
  });
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

beforeEach(() => resetMemoryStore());

describe("createOrder", () => {
  it("prices from the database, assigns sequential IDs and starts as pending_payment", async () => {
    const r1 = await createOrder(input(), { repos, now });
    const r2 = await createOrder(input(), { repos, now });
    expect(r1.ok && r2.ok).toBe(true);
    if (!r1.ok || !r2.ok) return;
    expect(r1.value.orderId).toBe("VBR-20261129-001");
    expect(r2.value.orderId).toBe("VBR-20261129-002");
    expect(r1.value.status).toBe("pending_payment");
    expect(r1.value.subtotalPaise).toBe(sellingPrice(kurti) * 2);
    expect(r1.value.totalPaise).toBe(r1.value.subtotalPaise + r1.value.shippingPaise);
    expect(r1.value.customer.phone).toBe("9876543210");
    expect(r1.value.items[0]).toMatchObject({
      sku: inStock.sku,
      qty: 2,
      color: expect.any(String),
    });
  });

  it("ignores any client-supplied price fields (schema strips them)", async () => {
    const tampered = {
      ...input(),
      items: [{ productId: kurti.id, variantSku: inStock.sku, qty: 1, unitPricePaise: 1 }],
      totalPaise: 1,
    };
    const r = await createOrder(checkoutInputSchema.parse(tampered), { repos, now });
    expect(r.ok && r.value.subtotalPaise).toBe(sellingPrice(kurti));
  });

  it("merges duplicate lines before checking stock", async () => {
    const half = Math.ceil(inStock.stock / 2) + 1;
    const r = await createOrder(
      input({
        items: [
          { productId: kurti.id, variantSku: inStock.sku, qty: Math.min(half, 10) },
          { productId: kurti.id, variantSku: inStock.sku, qty: Math.min(half, 10) },
        ],
      }),
      { repos, now },
    );
    expect(r).toMatchObject({ ok: false, code: "out_of_stock" });
  });

  it("rejects unknown/hidden products and unknown variants", async () => {
    expect(
      await createOrder(input({ items: [{ productId: "nope", variantSku: "X-1", qty: 1 }] }), {
        repos,
        now,
      }),
    ).toMatchObject({ ok: false, code: "unavailable" });
    await repos.products.update(kurti.id, { isVisible: false });
    expect(await createOrder(input(), { repos, now })).toMatchObject({
      ok: false,
      code: "unavailable",
    });
  });

  it("applies a valid coupon and rejects an invalid one with a reason", async () => {
    const big = seedProducts.find((p) => p.slug === "chanderi-silk-festive-kurta-set")!;
    const v = big.variants.find((x) => x.stock > 0)!;
    const ok = await createOrder(
      input({ items: [{ productId: big.id, variantSku: v.sku, qty: 1 }], couponCode: "WELCOME10" }),
      { repos, now },
    );
    expect(ok.ok && ok.value.discountPaise).toBe(300_00); // 10% capped at ₹300
    expect(ok.ok && ok.value.couponCode).toBe("WELCOME10");
    const bad = await createOrder(input({ couponCode: "NOSUCHCODE" }), { repos, now });
    expect(bad).toMatchObject({ ok: false, code: "coupon_invalid" });
  });
});

describe("submitPayment", () => {
  it("records UTR + screenshot, moves to payment_submitted and builds the WhatsApp message", async () => {
    const r = await createOrder(input(), { repos, now });
    if (!r.ok) throw new Error("setup");
    const p = await submitPayment(
      r.value.orderId,
      "412345678901",
      { data: PNG, filename: "x.png" },
      { repos, now },
    );
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.value.order).toMatchObject({ status: "payment_submitted", utr: "412345678901" });
    expect(p.value.order.screenshotFileId).toBeTruthy();
    expect(p.value.message).toContain(r.value.orderId);
    expect(p.value.message).toContain("412345678901");
    expect(p.value.order.statusHistory.map((h) => h.status)).toEqual([
      "pending_payment",
      "payment_submitted",
    ]);
  });

  it("rejects non-image files by magic bytes", async () => {
    const r = await createOrder(input(), { repos, now });
    if (!r.ok) throw new Error("setup");
    const fake = new TextEncoder().encode("<svg onload=alert(1)>");
    expect(
      await submitPayment(
        r.value.orderId,
        "412345678901",
        { data: fake, filename: "a.png" },
        { repos, now },
      ),
    ).toMatchObject({
      ok: false,
      code: "invalid_file",
    });
  });

  it("refuses a UTR already used on another order", async () => {
    const a = await createOrder(input(), { repos, now });
    const b = await createOrder(input(), { repos, now });
    if (!a.ok || !b.ok) throw new Error("setup");
    await submitPayment(a.value.orderId, "412345678901", undefined, { repos, now });
    expect(
      await submitPayment(b.value.orderId, "412345678901", undefined, { repos, now }),
    ).toMatchObject({
      ok: false,
      code: "utr_used",
    });
  });

  it("refuses changes once the payment is verified", async () => {
    const r = await createOrder(input(), { repos, now });
    if (!r.ok) throw new Error("setup");
    await repos.orders.update(r.value.id, { status: "paid" });
    expect(
      await submitPayment(r.value.orderId, "412345678901", undefined, { repos, now }),
    ).toMatchObject({
      ok: false,
      code: "already_verified",
    });
  });
});

describe("lookupOrder", () => {
  it("returns the order only when Order ID AND phone match", async () => {
    const r = await createOrder(input(), { repos, now });
    if (!r.ok) throw new Error("setup");
    expect((await lookupOrder(r.value.orderId, "9876543210", { repos }))?.orderId).toBe(
      r.value.orderId,
    );
    expect(await lookupOrder(r.value.orderId, "9876543211", { repos })).toBeNull();
    expect(await lookupOrder("VBR-20261129-999", "9876543210", { repos })).toBeNull();
  });
  it("customer view hides internal fields", async () => {
    const r = await createOrder(input(), { repos, now });
    if (!r.ok) throw new Error("setup");
    const view = toCustomerView(r.value);
    expect(view).not.toHaveProperty("phoneHash");
    expect(view).not.toHaveProperty("id");
    expect(view).not.toHaveProperty("screenshotFileId");
  });
});

describe("detectImageType", () => {
  it("detects JPEG, PNG, WEBP and rejects others", () => {
    expect(detectImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectImageType(PNG)).toBe("image/png");
    expect(detectImageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(detectImageType(new TextEncoder().encode("GIF89a"))).toBeNull();
  });
});
