import { NextResponse, type NextRequest } from "next/server";
import { detectImageType, EXTENSION_FOR, MAX_UPLOAD_BYTES } from "@/lib/image-validation";
import { adminOrNull } from "@/server/auth/admin";
import { productImageUrl } from "@/server/files";
import { getRepositories } from "@/server/repositories";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Admin product-image upload (already compressed/resized in the browser). Validates by magic
 * bytes and size, then stores in the public-read "product-images" bucket.
 */
export async function POST(req: NextRequest) {
  const admin = await adminOrNull();
  if (!admin) return json({ ok: false, message: "Not signed in." }, 401);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) {
    return json({ ok: false, message: "Image must be 5 MB or smaller." }, 413);
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0)
    return json({ ok: false, message: "No file received." }, 400);
  if (file.size > MAX_UPLOAD_BYTES)
    return json({ ok: false, message: "Image must be 5 MB or smaller." }, 413);

  const data = new Uint8Array(await file.arrayBuffer());
  const type = detectImageType(data);
  if (!type) return json({ ok: false, message: "Only JPG, PNG or WEBP images are allowed." }, 422);

  const base = (String(form?.get("name") ?? "") || file.name.replace(/\.\w+$/, ""))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  const fileId = await getRepositories().files.put("product-images", {
    data,
    filename: `${base || "product-image"}.${EXTENSION_FOR[type]}`,
    mimeType: type,
  });
  return json({ ok: true, fileId, url: productImageUrl(fileId) });
}
