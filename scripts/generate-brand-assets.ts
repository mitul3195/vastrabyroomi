/**
 * Builds every logo/icon size the site uses from ONE high-resolution source file:
 *
 *   assets/brand/logo-source.png   your original logo (square, transparent corners) — not served
 *
 * Outputs (all small, optimised):
 *   public/logo.png           512×512  Organization structured data, press page download
 *   src/assets/logo-badge.png 512×512  header / footer / press page (next/image resizes it further)
 *   src/app/icon.png          192×192  browser tab icon (Next.js app icon convention)
 *   src/assets/logo-receipt.png 160×160 PDF receipts
 *   src/app/apple-icon.png    180×180  iPhone home-screen icon (cream background — iOS shows
 *                                      transparent areas as black)
 *
 * To change the logo: replace assets/brand/logo-source.png, then run `npm run brand-assets`.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const CREAM = "#fbf7f0";
const root = process.cwd();
const SOURCE = path.join(root, "assets", "brand", "logo-source.png");

async function square(size: number, out: string, background?: string) {
  let img = sharp(SOURCE).resize(size, size, {
    fit: "contain",
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  });
  if (background) img = img.flatten({ background });
  await mkdir(path.dirname(out), { recursive: true });
  // Palette PNG keeps detail while cutting the size dramatically.
  const info = await img.png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(out);
  console.log(`  ${path.relative(root, out)}  ${size}×${size}  ${Math.round(info.size / 1024)} KB`);
}

async function main() {
  console.log("Generating brand assets from assets/brand/logo-source.png");
  await square(512, path.join(root, "public", "logo.png"));
  await square(512, path.join(root, "src", "assets", "logo-badge.png"));
  await square(192, path.join(root, "src", "app", "icon.png"));
  await square(180, path.join(root, "src", "app", "apple-icon.png"), CREAM);

  // PDF receipts: small full-colour PNG (react-pdf embeds it as-is; 160px ≈ 200 dpi at 56pt).
  const receipt = path.join(root, "src", "assets", "logo-receipt.png");
  const info = await sharp(SOURCE)
    .resize(160, 160, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toFile(receipt);
  console.log(`  ${path.relative(root, receipt)}  160×160  ${Math.round(info.size / 1024)} KB`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
