import { siteConfig } from "@/config/site";
import type { Coupon } from "./schemas/misc";

/**
 * Pure price calculation shared by the cart preview (client) and order creation (server).
 * The SERVER result is authoritative: it is computed from database prices, never client input.
 * All amounts are integer paise.
 */

export type PricedLine = { unitPricePaise: number; qty: number };

export type CouponEvaluation =
  | { ok: true; discountPaise: number; code: string }
  | { ok: false; reason: CouponRejection; code: string };

export type CouponRejection =
  "inactive" | "expired" | "usage_limit_reached" | "min_order_not_met" | "not_found";

export const COUPON_REJECTION_MESSAGES: Record<CouponRejection, string> = {
  inactive: "This coupon is not active.",
  expired: "This coupon has expired.",
  usage_limit_reached: "This coupon has reached its usage limit.",
  min_order_not_met: "Your order total is below this coupon's minimum.",
  not_found: "We couldn't find that coupon code.",
};

export type Totals = {
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  totalPaise: number;
  coupon?: CouponEvaluation;
};

export type ShippingPolicy = { shippingFeePaise: number; freeShippingThresholdPaise: number };

const defaultShipping: ShippingPolicy = {
  shippingFeePaise: siteConfig.policies.shippingFeePaise,
  freeShippingThresholdPaise: siteConfig.policies.freeShippingThresholdPaise,
};

export function lineTotal(line: PricedLine): number {
  if (!Number.isInteger(line.unitPricePaise) || line.unitPricePaise < 0) {
    throw new RangeError("unitPricePaise must be a non-negative integer");
  }
  if (!Number.isInteger(line.qty) || line.qty < 1) throw new RangeError("qty must be >= 1");
  return line.unitPricePaise * line.qty;
}

export function subtotal(lines: readonly PricedLine[]): number {
  return lines.reduce((sum, l) => sum + lineTotal(l), 0);
}

export function evaluateCoupon(
  coupon: Coupon | null | undefined,
  subtotalPaise: number,
  now: Date = new Date(),
  code = coupon?.code ?? "",
): CouponEvaluation {
  if (!coupon) return { ok: false, reason: "not_found", code };
  if (!coupon.isActive) return { ok: false, reason: "inactive", code: coupon.code };
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= now.getTime()) {
    return { ok: false, reason: "expired", code: coupon.code };
  }
  if (coupon.usageLimit !== undefined && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, reason: "usage_limit_reached", code: coupon.code };
  }
  if (subtotalPaise < coupon.minOrderPaise) {
    return { ok: false, reason: "min_order_not_met", code: coupon.code };
  }
  let discount =
    coupon.type === "percent" ? Math.floor((subtotalPaise * coupon.value) / 100) : coupon.value;
  if (coupon.type === "percent" && coupon.maxDiscountPaise !== undefined) {
    discount = Math.min(discount, coupon.maxDiscountPaise);
  }
  discount = Math.min(discount, subtotalPaise);
  return { ok: true, discountPaise: discount, code: coupon.code };
}

/** Shipping is free when the amount after discount reaches the threshold. Empty cart → 0. */
export function shippingFor(
  amountAfterDiscountPaise: number,
  hasItems: boolean,
  policy: ShippingPolicy = defaultShipping,
): number {
  if (!hasItems) return 0;
  return amountAfterDiscountPaise >= policy.freeShippingThresholdPaise
    ? 0
    : policy.shippingFeePaise;
}

export function computeTotals(
  lines: readonly PricedLine[],
  opts: { coupon?: Coupon | null; couponCode?: string; now?: Date; shipping?: ShippingPolicy } = {},
): Totals {
  const subtotalPaise = subtotal(lines);
  let coupon: CouponEvaluation | undefined;
  if (opts.couponCode || opts.coupon) {
    coupon = evaluateCoupon(opts.coupon, subtotalPaise, opts.now, opts.couponCode);
  }
  const discountPaise = coupon?.ok ? coupon.discountPaise : 0;
  const afterDiscount = subtotalPaise - discountPaise;
  const shippingPaise = shippingFor(afterDiscount, lines.length > 0, opts.shipping);
  return {
    subtotalPaise,
    discountPaise,
    shippingPaise,
    totalPaise: afterDiscount + shippingPaise,
    coupon,
  };
}
