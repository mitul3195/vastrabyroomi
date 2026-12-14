"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { indianMobile } from "@/lib/schemas/common";
import { isValidOrderId, normaliseOrderId } from "@/lib/order-id";
import { lookupOrder } from "@/server/orders";
import { grantOrderAccess } from "@/server/security/order-access";
import { rateLimit, rateLimitByIp, retryMessage } from "@/server/security/rate-limit";
import { verifyTurnstile } from "@/server/security/turnstile";

export type LookupState = { message?: string; orderId?: string; phone?: string };

const schema = z.object({
  orderId: z
    .string()
    .transform(normaliseOrderId)
    .refine(isValidOrderId, "Order ID looks like VBR-20261129-001"),
  phone: indianMobile,
  website: z.string().max(0).optional(),
  turnstileToken: z.string().max(4096).optional(),
});

const NOT_FOUND =
  "We couldn't find an order with that Order ID and mobile number. Please check both and try again.";

/**
 * Order ID + phone lookup (track order & order-page verification). Returns exactly one order
 * or a generic message (no hint whether the Order ID exists). Rate-limited per IP and per order.
 */
export async function lookupOrderAction(
  _prev: LookupState,
  formData: FormData,
): Promise<LookupState> {
  const raw = {
    orderId: String(formData.get("orderId") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    website: String(formData.get("website") ?? ""),
    turnstileToken: formData.get("cf-turnstile-response")?.toString(),
  };
  const echo = { orderId: raw.orderId, phone: raw.phone };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { ...echo, message: parsed.error.issues[0]?.message ?? "Please check your details." };
  }

  const ipLimit = await rateLimitByIp("lookup");
  if (!ipLimit.ok) return { ...echo, message: retryMessage(ipLimit) };
  const orderLimit = await rateLimit("lookupPerOrder", parsed.data.orderId);
  if (!orderLimit.ok) return { ...echo, message: retryMessage(orderLimit) };

  if (!(await verifyTurnstile(parsed.data.turnstileToken))) {
    return { ...echo, message: "Please complete the verification check and try again." };
  }

  const order = await lookupOrder(parsed.data.orderId, parsed.data.phone);
  if (!order) return { ...echo, message: NOT_FOUND };

  await grantOrderAccess(order.orderId);
  redirect(`/order/${order.orderId}`);
}
