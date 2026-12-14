import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { isValidOrderId, normaliseOrderId } from "@/lib/order-id";
import { CATALOG_TAGS } from "@/server/catalog";
import { phonePeEnabled } from "@/server/payments/phonepe";
import { syncLatestPhonePeAttempt } from "@/server/payments/phonepe-orders";
import { rateLimitByIp } from "@/server/security/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Where PhonePe sends the customer back after paying (GET or POST — the docs don't say which).
 * Reconciles the order's latest attempt with PhonePe's status API (best effort — the order page
 * keeps polling and the webhook also confirms), then 303-redirects to the order page.
 * The redirect carries no trusted data and needs no auth: reconciling only reads PhonePe's truth.
 */
async function handle(req: NextRequest) {
  const orderId = normaliseOrderId(req.nextUrl.searchParams.get("order") ?? "");
  if (!isValidOrderId(orderId)) return NextResponse.redirect(new URL("/", req.url), 303);

  if (phonePeEnabled() && (await rateLimitByIp("phonepeReturn")).ok) {
    try {
      await syncLatestPhonePeAttempt(orderId, {
        onCatalogChange: () => revalidateTag(CATALOG_TAGS.products, "max"),
      });
    } catch (e) {
      console.error("[phonepe] return sync failed:", e instanceof Error ? e.message : e);
    }
  }
  const to = new URL(`/order/${encodeURIComponent(orderId)}`, req.url);
  to.searchParams.set("payment", "phonepe");
  return NextResponse.redirect(to, 303);
}

export const GET = handle;
export const POST = handle;
