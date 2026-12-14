import type { ProductVariant, Size } from "../schemas/product";

/**
 * Variant SKUs and the size × colour / shade grid. Shared by the seed data, the admin product
 * editor and the CSV import so every path produces identical SKUs.
 *   apparel:   VBR-KT-001-MAROON-M   (base, first 6 chars of colour slug, size)
 *   cosmetics: VBR-CS-001-JETBLACK   (base, first 8 chars of shade slug)
 */
const code = (slug: string, len: number) =>
  slug
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, len);

export function apparelSku(base: string, colorSlug: string | undefined, size: Size): string {
  return colorSlug ? `${base}-${code(colorSlug, 6)}-${size}` : `${base}-${size}`;
}

export function shadeSku(base: string, shadeSlug: string): string {
  return `${base}-${code(shadeSlug, 8)}`;
}

/** Stable key for a variant cell in the editor's stock grid. */
export function variantKey(v: { size?: string; color?: string; shade?: string }): string {
  return [v.color ?? v.shade ?? "", v.size ?? ""].join("|");
}

/**
 * Build the full variant list. `stockFor(key)` supplies stock for each cell (default 0).
 * Apparel without colours gets one variant per size; cosmetics without shades gets one "default".
 */
export function buildVariants(opts: {
  baseSku: string;
  isCosmetic: boolean;
  sizes: Size[];
  colorSlugs: string[];
  shadeSlugs: string[];
  stockFor: (key: string) => number;
}): ProductVariant[] {
  const stock = (key: string) => Math.max(0, Math.floor(opts.stockFor(key) || 0));
  if (opts.isCosmetic) {
    if (!opts.shadeSlugs.length) return [{ sku: opts.baseSku, stock: stock(variantKey({})) }];
    return opts.shadeSlugs.map((shade) => ({
      sku: shadeSku(opts.baseSku, shade),
      shade,
      stock: stock(variantKey({ shade })),
    }));
  }
  const colors = opts.colorSlugs.length ? opts.colorSlugs : [undefined];
  const sizes = opts.sizes.length ? opts.sizes : [];
  if (!sizes.length) {
    return colors.map((color) => ({
      sku: color ? `${opts.baseSku}-${code(color, 6)}` : opts.baseSku,
      ...(color ? { color } : {}),
      stock: stock(variantKey({ color })),
    }));
  }
  return colors.flatMap((color) =>
    sizes.map((size) => ({
      sku: apparelSku(opts.baseSku, color, size),
      size,
      ...(color ? { color } : {}),
      stock: stock(variantKey({ color, size })),
    })),
  );
}

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}
