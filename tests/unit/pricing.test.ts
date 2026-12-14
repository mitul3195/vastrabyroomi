import { describe, expect, it } from "vitest";
import { computeTotals, evaluateCoupon, lineTotal, shippingFor } from "@/lib/pricing";
import type { Coupon } from "@/lib/schemas/misc";

const policy = { shippingFeePaise: 99_00, freeShippingThresholdPaise: 999_00 };
const pct: Coupon = {
  id: "c1",
  code: "WELCOME10",
  type: "percent",
  value: 10,
  minOrderPaise: 999_00,
  maxDiscountPaise: 300_00,
  usedCount: 0,
  isActive: true,
};
const flat: Coupon = {
  id: "c2",
  code: "FLAT200",
  type: "flat",
  value: 200_00,
  minOrderPaise: 0,
  usedCount: 0,
  isActive: true,
};
const now = new Date("2026-11-29T10:00:00+05:30");

describe("lineTotal", () => {
  it("multiplies integer paise by qty", () =>
    expect(lineTotal({ unitPricePaise: 899_00, qty: 3 })).toBe(2697_00));
  it("rejects bad qty and fractional prices", () => {
    expect(() => lineTotal({ unitPricePaise: 899_00, qty: 0 })).toThrow();
    expect(() => lineTotal({ unitPricePaise: 899.5, qty: 1 })).toThrow();
  });
});

describe("shippingFor", () => {
  it("charges below threshold, free at/above, zero for empty cart", () => {
    expect(shippingFor(998_99, true, policy)).toBe(99_00);
    expect(shippingFor(999_00, true, policy)).toBe(0);
    expect(shippingFor(0, false, policy)).toBe(0);
  });
});

describe("evaluateCoupon", () => {
  it("applies percent with cap", () => {
    expect(evaluateCoupon(pct, 2000_00, now)).toEqual({
      ok: true,
      discountPaise: 200_00,
      code: "WELCOME10",
    });
    expect(evaluateCoupon(pct, 5000_00, now)).toMatchObject({ ok: true, discountPaise: 300_00 });
  });
  it("floors percent discounts to whole paise", () => {
    expect(
      evaluateCoupon({ ...pct, minOrderPaise: 0, maxDiscountPaise: undefined }, 999, now),
    ).toMatchObject({ discountPaise: 99 });
  });
  it("never discounts more than the subtotal", () => {
    expect(evaluateCoupon(flat, 150_00, now)).toMatchObject({ ok: true, discountPaise: 150_00 });
  });
  it("rejects min order, expiry, inactive, usage limit, missing", () => {
    expect(evaluateCoupon(pct, 500_00, now)).toMatchObject({
      ok: false,
      reason: "min_order_not_met",
    });
    expect(
      evaluateCoupon({ ...flat, expiresAt: "2026-11-01T00:00:00+05:30" }, 500_00, now),
    ).toMatchObject({ ok: false, reason: "expired" });
    expect(evaluateCoupon({ ...flat, isActive: false }, 500_00, now)).toMatchObject({
      ok: false,
      reason: "inactive",
    });
    expect(evaluateCoupon({ ...flat, usageLimit: 5, usedCount: 5 }, 500_00, now)).toMatchObject({
      ok: false,
      reason: "usage_limit_reached",
    });
    expect(evaluateCoupon(null, 500_00, now, "NOPE")).toEqual({
      ok: false,
      reason: "not_found",
      code: "NOPE",
    });
  });
});

describe("computeTotals", () => {
  it("adds shipping below threshold", () => {
    expect(computeTotals([{ unitPricePaise: 699_00, qty: 1 }], { shipping: policy })).toMatchObject(
      {
        subtotalPaise: 699_00,
        discountPaise: 0,
        shippingPaise: 99_00,
        totalPaise: 798_00,
      },
    );
  });
  it("applies coupon before deciding free shipping", () => {
    // ₹1,049 − 10% (₹104.90) = ₹944.10 → below ₹999, so shipping applies
    const t = computeTotals([{ unitPricePaise: 1049_00, qty: 1 }], {
      coupon: pct,
      now,
      shipping: policy,
    });
    expect(t).toMatchObject({
      subtotalPaise: 1049_00,
      discountPaise: 104_90,
      shippingPaise: 99_00,
      totalPaise: 1043_10,
    });
  });
  it("ignores an invalid coupon but reports why", () => {
    const t = computeTotals([{ unitPricePaise: 500_00, qty: 1 }], {
      coupon: pct,
      now,
      shipping: policy,
    });
    expect(t.discountPaise).toBe(0);
    expect(t.coupon).toMatchObject({ ok: false, reason: "min_order_not_met" });
  });
  it("is zero for an empty cart", () => {
    expect(computeTotals([], { shipping: policy }).totalPaise).toBe(0);
  });
});
