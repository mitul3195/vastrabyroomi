"use server";

import { z } from "zod";
import { checkoutInputSchema } from "@/lib/schemas/order";
import { createOrder } from "@/server/orders";
import { grantOrderAccess } from "@/server/security/order-access";
import { rateLimitByIp, retryMessage } from "@/server/security/rate-limit";
import { verifyTurnstile } from "@/server/security/turnstile";

export type PlaceOrderResult =
  | { ok: true; orderId: string }
  | { ok: false; message: string; fieldErrors?: Record<string, string[]> };

/**
 * Creates the order as "pending_payment". Everything is re-validated here; prices, stock and
 * totals are computed on the server from the database.
 */
export async function placeOrderAction(raw: unknown): Promise<PlaceOrderResult> {
  const parsed = checkoutInputSchema.safeParse(raw);
  if (!parsed.success) {
    // Honeypot filled → generic error, no hint to bots.
    return {
      ok: false,
      message: "Please check the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors as Record<string, string[]>,
    };
  }

  const limit = await rateLimitByIp("placeOrder");
  if (!limit.ok) return { ok: false, message: retryMessage(limit) };

  if (!(await verifyTurnstile(parsed.data.turnstileToken))) {
    return { ok: false, message: "Please complete the verification check and try again." };
  }

  const result = await createOrder(parsed.data);
  if (!result.ok) return { ok: false, message: result.message };

  await grantOrderAccess(result.value.orderId);
  return { ok: true, orderId: result.value.orderId };
}
