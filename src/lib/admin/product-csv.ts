import { slugify, variantKey } from "../catalog/variants";
import {
  CATEGORY_SLUGS,
  SIZES,
  UNDERTONES,
  type Category,
  type Product,
  type Size,
} from "../schemas/product";
import {
  emptyProductForm,
  paiseToRupeesInput,
  productToForm,
  type ProductFormPayload,
} from "./product-form";

/**
 * Product CSV format (one row per product). Lists use "|". Images, FAQs and specifications are
 * managed in the editor and are KEPT when a row updates an existing product (matched by slug).
 */
export const PRODUCT_CSV_COLUMNS = [
  "slug",
  "name",
  "category",
  "sku",
  "price",
  "sale_price",
  "short_description",
  "description",
  "fabric",
  "fabric_composition",
  "sizes",
  "colors",
  "shades",
  "stock",
  "care_instructions",
  "ingredients",
  "how_to_use",
  "skin_types",
  "tags",
  "seo_title",
  "meta_description",
  "visible",
  "featured",
  "new",
  "bestseller",
] as const;

export const PRODUCT_CSV_HELP: Record<(typeof PRODUCT_CSV_COLUMNS)[number], string> = {
  slug: "URL slug. Existing slug = update that product; new slug = create. Empty = made from the name.",
  name: "Product name (required)",
  category: `One of: ${CATEGORY_SLUGS.join(", ")}`,
  sku: "Base SKU, e.g. VBR-KT-010 (required)",
  price: "MRP in rupees, e.g. 1299",
  sale_price: "Discounted price in rupees (optional)",
  short_description: "10–300 characters",
  description: "Full description (use \\n\\n in a quoted cell for paragraphs)",
  fabric: "Apparel: fabric filter value, e.g. Cotton",
  fabric_composition: "Apparel: e.g. 100% cotton",
  sizes: "Apparel: S|M|L|XL|XXL|3XL|4XL|5XL|6XL",
  colors: "Apparel: Name:#hex|Name:#hex, e.g. Maroon:#7a1e34|Teal:#1c6e6e",
  shades: "Cosmetics: Name:#hex[:undertone], e.g. Brick Red:#8e2f25:warm",
  stock: "Stock for EVERY variant (number). Fine-tune per size/colour in the editor.",
  care_instructions: "Lines separated by |",
  ingredients: "Cosmetics: full ingredient list",
  how_to_use: "Cosmetics: steps separated by |",
  skin_types: "Cosmetics: all|dry|oily|combination|normal|sensitive",
  tags: "Separated by |",
  seo_title: "Optional, ≤ 60 characters recommended",
  meta_description: "Optional, ≤ 155 characters",
  visible: "yes / no (default yes)",
  featured: "yes / no",
  new: "yes / no",
  bestseller: "yes / no",
};

const list = (v: string | undefined) =>
  (v ?? "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

const bool = (v: string | undefined, fallback: boolean) => {
  const s = (v ?? "").trim().toLowerCase();
  if (!s) return fallback;
  return ["yes", "y", "true", "1"].includes(s);
};

/** "Name:#hex[:undertone]" entries. */
function swatches(v: string | undefined) {
  return list(v).map((entry) => {
    const [name = "", hex = "", undertone = ""] = entry.split(":").map((s) => s.trim());
    return {
      name,
      slug: slugify(name),
      hex: /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : hex,
      undertone: (UNDERTONES as readonly string[]).includes(undertone)
        ? (undertone as (typeof UNDERTONES)[number])
        : undefined,
    };
  });
}

/**
 * CSV record → editor payload. When `existing` is given (slug match), fields missing from the CSV
 * keep their current values, and images/FAQs/specs are always preserved.
 */
export function csvRecordToForm(r: Record<string, string>, existing?: Product): ProductFormPayload {
  const base = existing
    ? productToForm(existing)
    : emptyProductForm((r.category as Category) || "kurtis");
  const has = (k: string) => (r[k] ?? "") !== "";
  const category = (has("category") ? r.category : base.category) as Category;
  const isCosmetic = category === "cosmetics";

  const sizes = has("sizes")
    ? (list(r.sizes)
        .map((s) => s.toUpperCase())
        .filter((s) => (SIZES as readonly string[]).includes(s)) as Size[])
    : base.sizes;
  const colors = has("colors")
    ? swatches(r.colors).map(({ name, slug, hex }) => ({ name, slug, hex }))
    : base.colors;
  const shades = has("shades")
    ? swatches(r.shades).map(({ name, slug, hex, undertone }) => ({
        name,
        slug,
        hex,
        undertone,
        skinTones: [],
      }))
    : base.shades;

  let stock = base.stock;
  if (has("stock")) {
    const n = Math.max(0, Math.floor(Number(r.stock) || 0));
    stock = {};
    const rows = isCosmetic
      ? shades.length
        ? shades.map((s) => ({ shade: s.slug }))
        : [{}]
      : (colors.length ? colors : [{ slug: undefined }]).map((c) => ({
          color: (c as { slug?: string }).slug,
        }));
    for (const row of rows) {
      if (isCosmetic || !sizes.length) stock[variantKey(row)] = n;
      else for (const size of sizes) stock[variantKey({ ...row, size })] = n;
    }
  }

  const pick = (k: string, current: string) => (has(k) ? r[k]! : current);
  return {
    ...base,
    name: pick("name", base.name),
    slug: has("slug") ? slugify(r.slug!) : base.slug || slugify(r.name ?? ""),
    category,
    sku: pick("sku", base.sku).toUpperCase(),
    price: pick("price", base.price),
    salePrice: has("sale_price") ? r.sale_price! : base.salePrice,
    shortDescription: pick("short_description", base.shortDescription),
    description: pick("description", base.description).replace(/\\n/g, "\n"),
    fabric: pick("fabric", base.fabric),
    fabricComposition: pick("fabric_composition", base.fabricComposition),
    sizes,
    colors,
    shades,
    stock,
    careInstructions: has("care_instructions")
      ? list(r.care_instructions).join("\n")
      : base.careInstructions,
    ingredients: pick("ingredients", base.ingredients),
    howToUse: has("how_to_use") ? list(r.how_to_use).join("\n") : base.howToUse,
    skinTypes: has("skin_types") ? list(r.skin_types).map((s) => s.toLowerCase()) : base.skinTypes,
    tags: has("tags") ? list(r.tags).join(", ") : base.tags,
    seoTitle: pick("seo_title", base.seoTitle),
    metaDescription: pick("meta_description", base.metaDescription),
    isVisible: bool(r.visible, base.isVisible),
    isFeatured: bool(r.featured, base.isFeatured),
    isNew: bool(r.new, base.isNew),
    isBestSeller: bool(r.bestseller, base.isBestSeller),
  };
}

/** Product → CSV row (export / template). Stock column = smallest variant stock. */
export function productToCsvRow(p: Product): string[] {
  const minStock = p.variants.length ? Math.min(...p.variants.map((v) => v.stock)) : 0;
  const values: Record<(typeof PRODUCT_CSV_COLUMNS)[number], string> = {
    slug: p.slug,
    name: p.name,
    category: p.category,
    sku: p.sku,
    price: paiseToRupeesInput(p.pricePaise),
    sale_price: paiseToRupeesInput(p.salePaise),
    short_description: p.shortDescription,
    description: p.description,
    fabric: p.fabric ?? "",
    fabric_composition: p.fabricComposition ?? "",
    sizes: p.sizes.join("|"),
    colors: p.colors.map((c) => `${c.name}:${c.hex}`).join("|"),
    shades: p.shades.map((s) => [s.name, s.hex, s.undertone].filter(Boolean).join(":")).join("|"),
    stock: String(minStock),
    care_instructions: p.careInstructions.join("|"),
    ingredients: p.ingredients ?? "",
    how_to_use: p.howToUse.join("|"),
    skin_types: p.skinTypes.join("|"),
    tags: p.tags.join("|"),
    seo_title: p.seoTitle ?? "",
    meta_description: p.metaDescription ?? "",
    visible: p.isVisible ? "yes" : "no",
    featured: p.isFeatured ? "yes" : "no",
    new: p.isNew ? "yes" : "no",
    bestseller: p.isBestSeller ? "yes" : "no",
  };
  return PRODUCT_CSV_COLUMNS.map((c) => values[c]);
}
