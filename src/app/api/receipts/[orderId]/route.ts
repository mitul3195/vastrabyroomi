import { NextResponse } from "next/server";
import { isValidOrderId, normaliseOrderId } from "@/lib/order-id";
import { adminOrNull } from "@/server/auth/admin";
import { generateReceiptPdf } from "@/server/receipts/generate";
import { getRepositories } from "@/server/repositories";
import { hasOrderAccess } from "@/server/security/order-access";

export const dynamic = "force-dynamic";

const PAID = ["paid", "packed", "shipped", "delivered"];

/**
 * Receipt PDF download. Allowed for the customer (signed order-access cookie, i.e. verified with
 * their phone number) or an admin. Uses the stored PDF; regenerates it if the file is missing.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/receipts/[orderId]">) {
  const orderId = normaliseOrderId((await ctx.params).orderId);
  if (!isValidOrderId(orderId)) return new NextResponse("Not found", { status: 404 });
  if (!(await hasOrderAccess(orderId)) && !(await adminOrNull())) {
    return NextResponse.redirect(new URL(`/order/${orderId}`, _req.url));
  }

  const repos = getRepositories();
  const order = await repos.orders.getByOrderId(orderId);
  if (!order || !PAID.includes(order.status)) {
    return new NextResponse("Receipt is available after payment is verified.", { status: 404 });
  }

  let pdf = order.receiptFileId
    ? (await repos.files.get("receipts", order.receiptFileId))?.data
    : undefined;
  if (!pdf) {
    pdf = await generateReceiptPdf(order);
    const fileId = await repos.files.put("receipts", {
      data: pdf,
      filename: `Receipt-${order.orderId}.pdf`,
      mimeType: "application/pdf",
    });
    await repos.orders.update(order.id, { receiptFileId: fileId });
  }

  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Receipt-${order.orderId}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
