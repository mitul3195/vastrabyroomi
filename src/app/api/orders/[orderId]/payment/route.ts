import { NextResponse, type NextRequest } from "next/server";
import { isWhatsAppOrdering } from "@/config/site";
import { MAX_UPLOAD_BYTES } from "@/lib/image-validation";
import { isValidOrderId, normaliseOrderId } from "@/lib/order-id";
import { paymentSubmissionSchema } from "@/lib/schemas/order";
import { submitPayment, toCustomerView } from "@/server/orders";
import { hasOrderAccess } from "@/server/security/order-access";
import { rateLimitByIp, retryMessage } from "@/server/security/rate-limit";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });

/**
 * "I've paid" — multipart form: utr (12 digits), optional screenshot (jpg/png/webp ≤ 5 MB,
 * compressed in the browser first). Requires the signed order-access cookie.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/orders/[orderId]/payment">) {
  // WhatsApp ordering: payment is arranged in the chat, so there is no online UTR step.
  if (isWhatsAppOrdering())
    return json({ ok: false, message: "Please send your order to us on WhatsApp." }, 404);
  const orderId = normaliseOrderId((await ctx.params).orderId);
  if (!isValidOrderId(orderId)) return json({ ok: false, message: "Invalid order." }, 400);
  if (!(await hasOrderAccess(orderId))) {
    return json(
      { ok: false, message: "Please verify your mobile number to update this order." },
      403,
    );
  }

  const limit = await rateLimitByIp("submitPayment");
  if (!limit.ok) return json({ ok: false, message: retryMessage(limit) }, 429);

  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 64 * 1024) {
    return json({ ok: false, message: "Screenshot must be 5 MB or smaller." }, 413);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ ok: false, message: "Invalid form submission." }, 400);
  }

  const parsed = paymentSubmissionSchema.safeParse({
    utr: String(form.get("utr") ?? ""),
    website: String(form.get("website") ?? ""),
  });
  if (!parsed.success) {
    return json({ ok: false, message: parsed.error.issues[0]?.message ?? "Invalid UTR." }, 422);
  }

  const file = form.get("screenshot");
  let screenshot: { data: Uint8Array; filename: string } | undefined;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_UPLOAD_BYTES)
      return json({ ok: false, message: "Screenshot must be 5 MB or smaller." }, 413);
    screenshot = { data: new Uint8Array(await file.arrayBuffer()), filename: file.name };
  }

  const result = await submitPayment(orderId, parsed.data.utr, screenshot);
  if (!result.ok) {
    const status = result.code === "not_found" ? 404 : result.code === "invalid_file" ? 422 : 409;
    return json({ ok: false, message: result.message }, status);
  }
  return json({
    ok: true,
    order: toCustomerView(result.value.order),
    whatsappUrl: result.value.whatsappUrl,
    message: result.value.message,
  });
}
