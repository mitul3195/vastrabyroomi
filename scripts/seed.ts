/**
 * Loads the SAMPLE catalog into Appwrite: uploads placeholder images (publicly readable) to the
 * storage bucket,
 * upserts 12 products, 3 sample reviews and 2 coupons. Idempotent (products keyed by their seed ID).
 *
 *   npm run placeholders   # once, to generate the images
 *   npm run seed
 *
 * Pass --skip-images to store local /images/... paths instead of uploading.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ID } from "node-appwrite";
import { InputFile } from "node-appwrite/file";
import { productToRow, nullify, type StoredImage } from "../src/server/appwrite/mappers";
import {
  BUCKETS,
  filePermissions,
  productRowPermissions,
  TABLES,
} from "../src/server/appwrite/schema";
import { seedCoupons, seedReviews } from "../src/seed/misc";
import { seedProducts } from "../src/seed/products";
import { exists, scriptClient } from "./_appwrite";

const { env, tables, storage } = scriptClient();
const databaseId = env.APPWRITE_DATABASE_ID;
const skipImages = process.argv.includes("--skip-images");

/** Deterministic file IDs so re-running doesn't duplicate uploads (max 36 chars). */
function fileIdFor(localPath: string): string {
  const base = path
    .basename(localPath, ".webp")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 30);
  return `${localPath.includes("/thumbs/") ? "t" : "f"}${base}`.slice(0, 36);
}

async function upload(localPath: string): Promise<string> {
  const fileId = fileIdFor(localPath);
  const bucketId = env.APPWRITE_BUCKET_ID;
  if (await exists(() => storage.getFile({ bucketId, fileId }))) return fileId;
  const abs = path.join(process.cwd(), "public", localPath);
  const buf = await readFile(abs);
  await storage.createFile({
    bucketId,
    fileId,
    file: InputFile.fromBuffer(buf, path.basename(localPath)),
    permissions: filePermissions(BUCKETS.productImages),
  });
  return fileId;
}

async function upsertRow(
  tableId: string,
  rowId: string,
  data: Record<string, unknown>,
  permissions?: string[],
) {
  await tables.upsertRow({ databaseId, tableId, rowId, data, permissions });
}

async function main() {
  console.log(`Seeding ${seedProducts.length} products into ${databaseId}…`);
  for (const p of seedProducts) {
    const images: StoredImage[] = [];
    for (const img of p.images) {
      if (skipImages) {
        images.push({
          id: img.id,
          src: img.src,
          thumbSrc: img.thumbSrc,
          alt: img.alt,
          color: img.color,
          isMain: img.isMain,
          width: img.width,
          height: img.height,
        });
      } else {
        images.push({
          fileId: await upload(img.src),
          thumbId: await upload(img.thumbSrc),
          alt: img.alt,
          color: img.color,
          isMain: img.isMain,
          width: img.width,
          height: img.height,
        });
      }
    }
    const { id, ...rest } = p;
    await upsertRow(
      TABLES.products,
      id,
      productToRow(rest, images),
      productRowPermissions(p.isVisible, env.APPWRITE_ADMIN_TEAM_ID),
    );
    console.log(`  ✓ ${p.slug}`);
  }

  for (const r of seedReviews) {
    const { id, ...rest } = r;
    await upsertRow(TABLES.reviews, id, nullify(rest));
  }
  console.log(`  ✓ ${seedReviews.length} sample reviews (isSample=true)`);

  for (const c of seedCoupons) {
    const { id, usedCount: _ignored, ...rest } = c;
    // Don't reset usedCount of an existing coupon.
    const existing = await exists(() =>
      tables.getRow({ databaseId, tableId: TABLES.coupons, rowId: id }),
    );
    await upsertRow(
      TABLES.coupons,
      id ?? ID.unique(),
      nullify(existing ? rest : { ...rest, usedCount: 0 }),
    );
  }
  console.log(`  ✓ ${seedCoupons.length} coupons`);
  console.log("\nSeed complete.");
}

main().catch((err) => {
  console.error("\nSeed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
