import { NextResponse } from "next/server";
import { adminOrNull } from "@/server/auth/admin";
import { getRepositories } from "@/server/repositories";

export const dynamic = "force-dynamic";

/** Payment screenshot — admins only. Served with strict headers so it can never execute. */
export async function GET(_req: Request, ctx: RouteContext<"/api/admin/orders/[id]/screenshot">) {
  if (!(await adminOrNull())) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await ctx.params;
  const repos = getRepositories();
  const order = await repos.orders.getById(id);
  if (!order?.screenshotFileId) return new NextResponse("Not found", { status: 404 });
  const file = await repos.files.get("payment-screenshots", order.screenshotFileId);
  if (!file) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(Buffer.from(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${order.orderId}-payment"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; sandbox",
    },
  });
}
