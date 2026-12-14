import { NextResponse } from "next/server";
import { serverEnv } from "@/server/env";
import { getRepositories } from "@/server/repositories";

/**
 * Public product images in MEMORY mode (dev/tests). In Appwrite mode images are served directly
 * from the public-read bucket, so this route is not used.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/files/product-images/[id]">) {
  if (serverEnv.DATA_SOURCE !== "memory") return new NextResponse("Not found", { status: 404 });
  const { id } = await ctx.params;
  const file = await getRepositories().files.get("product-images", id);
  if (!file) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(Buffer.from(file.data), {
    headers: {
      "Content-Type": file.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
