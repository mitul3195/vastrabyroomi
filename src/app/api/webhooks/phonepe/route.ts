import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { CATALOG_TAGS } from "@/server/catalog";
import { verifyWebhookAuthorization } from "@/server/payments/phonepe";
import { syncPhonePePayment } from "@/server/payments/phonepe-orders";

export const dynamic = "force-dynamic";

const MAX_BODY = 64 * 1024;

/**
 * PhonePe webhook (Dashboard → Developer Settings → Webhook, SHA username/password method).
 * Events: checkout.order.completed / checkout.order.failed.
 *
 * The body is used ONLY to learn which merchantOrderId changed: the payment state always comes
 * from PhonePe's order-status API (syncPhonePePayment), so a forged body can't mark anything paid.
 * Idempotent; answers 2xx quickly as PhonePe requires.
 */
export async function POST(req: NextRequest) {
  if (!verifyWebhookAuthorization(req.headers.get("authorization"))) {
    console.warn("[phonepe] webhook rejected: bad or missing Authorization header");
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) {
    return NextResponse.json({ ok: false }, { status: 413 });
  }

  let event = "";
  let merchantOrderId = "";
  try {
    const body = (await req.json()) as {
      event?: unknown;
      payload?: { merchantOrderId?: unknown } | null;
    };
    event = typeof body.event === "string" ? body.event : "";
    merchantOrderId =
      typeof body.payload?.merchantOrderId === "string" ? body.payload.merchantOrderId : "";
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (!event.startsWith("checkout.order.") || !merchantOrderId) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    const r = await syncPhonePePayment(merchantOrderId, {
      onCatalogChange: () => revalidateTag(CATALOG_TAGS.products, "max"),
    });
    console.info(
      `[phonepe] webhook ${event} ${merchantOrderId}: state=${r.gatewayState} markedPaid=${r.markedPaid}`,
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[phonepe] webhook sync failed:", e instanceof Error ? e.message : e);
    // 5xx so PhonePe retries; the order page poll and return redirect also reconcile.
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
