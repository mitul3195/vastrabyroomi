import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { isValidOrderId, normaliseOrderId } from "@/lib/order-id";
import { CATALOG_TAGS } from "@/server/catalog";
import { phonePeEnabled } from "@/server/payments/phonepe";
import { startPhonePePayment, syncLatestPhonePeAttempt } from "@/server/payments/phonepe-orders";
import { hasOrderAccess } from "@/server/security/order-access";
import { rateLimitByIp, retryMessage, type LimitName } from "@/server/security/rate-limit";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });

async function guard(ctx: RouteContext<"/api/orders/[orderId]/phonepe">, limitName: LimitName) {
  if (!phonePeEnabled())
    return { error: json({ ok: false, message: "Online payment is not available." }, 404) };
  const orderId = normaliseOrderId((await ctx.params).orderId);
  if (!isValidOrderId(orderId))
    return { error: json({ ok: false, message: "Invalid order." }, 400) };
  if (!(await hasOrderAccess(orderId)))
    return {
      error: json(
        { ok: false, message: "Please verify your mobile number to pay for this order." },
        403,
      ),
    };
  const limit = await rateLimitByIp(limitName);
  if (!limit.ok) return { error: json({ ok: false, message: retryMessage(limit) }, 429) };
  return { orderId };
}

const onCatalogChange = () => revalidateTag(CATALOG_TAGS.products, "max");

/** Start a PhonePe checkout for this order → `{ ok, url }` (the browser navigates there). */
export async function POST(_req: Request, ctx: RouteContext<"/api/orders/[orderId]/phonepe">) {
  const g = await guard(ctx, "phonepeStart");
  if ("error" in g) return g.error;
  const r = await startPhonePePayment(g.orderId);
  if (!r.ok) {
    const status = r.code === "not_found" ? 404 : r.code === "not_payable" ? 409 : 502;
    return json({ ok: false, message: r.message }, status);
  }
  return json({ ok: true, url: r.checkoutUrl });
}

/** Poll: reconcile the latest attempt with PhonePe → `{ ok, gatewayState, status }`. */
export async function GET(_req: Request, ctx: RouteContext<"/api/orders/[orderId]/phonepe">) {
  const g = await guard(ctx, "phonepeStatus");
  if ("error" in g) return g.error;
  try {
    const r = await syncLatestPhonePeAttempt(g.orderId, { onCatalogChange });
    return json({ ok: true, gatewayState: r.gatewayState, status: r.order?.status ?? null });
  } catch (e) {
    console.error("[phonepe] status poll failed:", e instanceof Error ? e.message : e);
    return json({ ok: false, message: "Couldn't check the payment status. Retrying…" }, 502);
  }
}
