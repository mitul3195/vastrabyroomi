"use server";

import { z } from "zod";
import { cartLineInputSchema } from "@/lib/schemas/order";
import { quoteCart, type CartQuote } from "@/server/catalog";
import { rateLimitByIp } from "@/server/security/rate-limit";

const inputSchema = z.object({
  lines: z.array(cartLineInputSchema).max(20),
  couponCode: z.string().trim().max(32).optional(),
});

const EMPTY: CartQuote = {
  lines: [],
  subtotalPaise: 0,
  discountPaise: 0,
  shippingPaise: 0,
  totalPaise: 0,
  canCheckout: false,
};

/**
 * Server-priced cart (optionally with a coupon preview). Read-only: takes references and
 * returns DB prices/stock and totals. Coupon checks are rate-limited to stop code guessing.
 */
export async function quoteCartAction(lines: unknown, couponCode?: string): Promise<CartQuote> {
  const parsed = inputSchema.safeParse({ lines, couponCode: couponCode || undefined });
  if (!parsed.success) return EMPTY;
  const limit = await rateLimitByIp(parsed.data.couponCode ? "coupon" : "cartQuote");
  if (!limit.ok) {
    const quote = await quoteCart(parsed.data.lines);
    return parsed.data.couponCode
      ? {
          ...quote,
          coupon: {
            code: parsed.data.couponCode,
            ok: false,
            message: "Too many attempts. Please try again later.",
          },
        }
      : quote;
  }
  return quoteCart(parsed.data.lines, parsed.data.couponCode);
}
