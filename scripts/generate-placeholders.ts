/**
 * Generates labelled placeholder product images (WebP, 1200×1500 + 400×500 thumbs) for every
 * colour/shade in the seed catalog. Replace with real photography before launch.
 *
 *   npm run placeholders
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { PLACEHOLDER_IMAGE, placeholderImagePath, seedProducts } from "../src/seed/products";

const PUBLIC = path.resolve(process.cwd(), "public");

function escapeXml(s: string) {
  return s.replace(
    /[<>&'"]/g,
    (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!,
  );
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

const kurtaPath =
  "M480 300 L540 270 Q600 330 660 270 L720 300 L860 380 L820 560 L760 530 L770 1150 Q600 1190 430 1150 L440 530 L380 560 L340 380 Z";
const setPath = `${kurtaPath} M300 300 Q260 800 330 1250 L370 1250 Q320 800 350 320 Z`;
const shortPath =
  "M480 330 L540 300 Q600 360 660 300 L720 330 L860 410 L820 590 L760 560 L770 900 Q600 940 430 900 L440 560 L380 590 L340 410 Z";
const lipstickPath =
  "M520 560 L680 560 L680 1150 L520 1150 Z M540 400 L660 470 L660 560 L540 560 Z";
const bottlePath =
  "M470 520 L730 520 Q760 520 760 560 L760 1150 Q760 1180 730 1180 L470 1180 Q440 1180 440 1150 L440 560 Q440 520 470 520 Z M540 400 L660 400 L660 520 L540 520 Z";
const pencilPath = "M560 380 L640 380 L640 1180 L560 1180 Z M560 380 L600 300 L640 380 Z";

function shapeFor(slug: string, category: string) {
  if (category === "kurta-sets") return setPath;
  if (category === "short-kurtas") return shortPath;
  if (category === "cosmetics") {
    if (slug.includes("lipstick")) return lipstickPath;
    if (slug.includes("kajal")) return pencilPath;
    return bottlePath;
  }
  return kurtaPath;
}

function svg(name: string, swatchName: string, hex: string, shape: string) {
  const { width, height } = PLACEHOLDER_IMAGE;
  const stroke = luminance(hex) > 0.8 ? "#C9B79C" : "none";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBF7F0"/><stop offset="1" stop-color="#F1E6D3"/></linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect x="40" y="40" width="${width - 80}" height="${height - 80}" fill="none" stroke="#C8A24C" stroke-width="3" rx="24"/>
  <path d="${shape}" fill="${hex}" stroke="${stroke}" stroke-width="6"/>
  <text x="600" y="1290" text-anchor="middle" font-family="Georgia, serif" font-size="46" fill="#7A1E34">${escapeXml(name)}</text>
  <text x="600" y="1350" text-anchor="middle" font-family="Arial, sans-serif" font-size="34" fill="#66545A">${escapeXml(swatchName)} · Sample image</text>
  <text x="600" y="160" text-anchor="middle" font-family="Georgia, serif" font-size="40" letter-spacing="4" fill="#7D5F1A">VASTRA BY ROOMI</text>
</svg>`;
}

async function main() {
  let count = 0;
  for (const p of seedProducts) {
    const swatches = p.category === "cosmetics" ? p.shades : p.colors;
    for (const s of swatches) {
      const buf = Buffer.from(svg(p.name, s.name, s.hex, shapeFor(p.slug, p.category)));
      const full = path.join(PUBLIC, placeholderImagePath(p.slug, s.slug));
      const thumb = path.join(PUBLIC, placeholderImagePath(p.slug, s.slug, true));
      await mkdir(path.dirname(full), { recursive: true });
      await mkdir(path.dirname(thumb), { recursive: true });
      await writeFile(full, await sharp(buf).webp({ quality: 78 }).toBuffer());
      await writeFile(
        thumb,
        await sharp(buf)
          .resize(PLACEHOLDER_IMAGE.thumbWidth, PLACEHOLDER_IMAGE.thumbHeight)
          .webp({ quality: 72 })
          .toBuffer(),
      );
      count++;
    }
  }
  console.log(`Generated ${count} placeholder images (+ thumbnails) in public/images/products`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
