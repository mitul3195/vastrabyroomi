import { z } from "zod";
import { cleanText, faqItemSchema, isoDate, paise, slug } from "./common";

export const CATEGORY_SLUGS = ["kurtis", "kurta-sets", "short-kurtas", "cosmetics"] as const;
export const categorySchema = z.enum(CATEGORY_SLUGS);
export type Category = z.infer<typeof categorySchema>;

export const SIZES = ["S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL"] as const;
export const sizeSchema = z.enum(SIZES);
export type Size = z.infer<typeof sizeSchema>;

export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const colorSchema = z.object({
  name: cleanText(40, 1),
  slug,
  hex: hexColor,
});
export type ProductColor = z.infer<typeof colorSchema>;

export const SKIN_TONES = ["fair", "light", "medium", "tan", "deep"] as const;
export const UNDERTONES = ["warm", "cool", "neutral"] as const;

export const shadeSchema = z.object({
  name: cleanText(40, 1),
  slug,
  hex: hexColor,
  undertone: z.enum(UNDERTONES).optional(),
  skinTones: z.array(z.enum(SKIN_TONES)).default([]),
});
export type ProductShade = z.infer<typeof shadeSchema>;

/**
 * Stock is tracked per variant (PLAN Q2): apparel = size × colour, cosmetics = shade.
 * Each variant has its own SKU. `color` / `shade` reference the slug of an entry in colors / shades.
 */
export const variantSchema = z.object({
  sku: z
    .string()
    .min(3)
    .max(64)
    .regex(/^[A-Z0-9-]+$/, "SKU: uppercase letters, digits and hyphens"),
  size: sizeSchema.optional(),
  color: slug.optional(),
  shade: slug.optional(),
  stock: z.number().int().min(0).max(100_000),
});
export type ProductVariant = z.infer<typeof variantSchema>;

/** Image as the UI consumes it (URLs already resolved by the repository adapter). */
export const productImageSchema = z.object({
  id: z.string().min(1),
  src: z.string().min(1),
  thumbSrc: z.string().min(1),
  alt: cleanText(160, 3),
  color: slug.optional(),
  isMain: z.boolean().default(false),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type ProductImage = z.infer<typeof productImageSchema>;

export const specSchema = z.object({ label: cleanText(40, 1), value: cleanText(200, 1) });
export type ProductSpec = z.infer<typeof specSchema>;

export const SKIN_TYPES = ["all", "dry", "oily", "combination", "normal", "sensitive"] as const;

/** Plain object schema (no refinements) so it can be .omit()/.extend()-ed. */
export const productObjectSchema = z.object({
  id: z.string().min(1),
  slug,
  name: cleanText(120, 3),
  category: categorySchema,
  pricePaise: paise.min(100),
  /** Discounted selling price; must be lower than pricePaise. */
  salePaise: paise.min(100).optional(),
  shortDescription: cleanText(300, 10),
  /** Markdown-lite (paragraphs + lists). Rendered as text — never as raw HTML. */
  description: cleanText(5000, 20),
  fabric: cleanText(60).optional(),
  fabricComposition: cleanText(200).optional(),
  careInstructions: z.array(cleanText(200, 2)).default([]),
  specs: z.array(specSchema).default([]),
  sizes: z.array(sizeSchema).default([]),
  colors: z.array(colorSchema).default([]),
  shades: z.array(shadeSchema).default([]),
  ingredients: cleanText(2000).optional(),
  howToUse: z.array(cleanText(300, 2)).default([]),
  skinTypes: z.array(z.enum(SKIN_TYPES)).default([]),
  variants: z.array(variantSchema).min(1),
  images: z.array(productImageSchema).max(6).default([]),
  faqs: z.array(faqItemSchema).default([]),
  tags: z.array(cleanText(40, 1)).default([]),
  sku: z
    .string()
    .min(3)
    .max(64)
    .regex(/^[A-Z0-9-]+$/),
  seoTitle: cleanText(70).optional(),
  metaDescription: cleanText(170).optional(),
  isFeatured: z.boolean().default(false),
  isNew: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isVisible: z.boolean().default(true),
  publishedAt: isoDate,
  /** Last meaningful content change — drives sitemap lastmod and "Updated on". */
  contentUpdatedAt: isoDate,
});

type RefinableProduct = Omit<z.infer<typeof productObjectSchema>, "id">;

/** Cross-field rules shared by the stored product and the admin input schemas. */
export function refineProduct(p: RefinableProduct, ctx: z.RefinementCtx): void {
  if (p.salePaise !== undefined && p.salePaise >= p.pricePaise) {
    ctx.addIssue({
      code: "custom",
      path: ["salePaise"],
      message: "Discount price must be lower than price",
    });
  }
  const colorSlugs = new Set(p.colors.map((c) => c.slug));
  const shadeSlugs = new Set(p.shades.map((s) => s.slug));
  const skus = new Set<string>();
  p.variants.forEach((v, i) => {
    if (skus.has(v.sku))
      ctx.addIssue({ code: "custom", path: ["variants", i, "sku"], message: "Duplicate SKU" });
    skus.add(v.sku);
    if (v.color && !colorSlugs.has(v.color))
      ctx.addIssue({ code: "custom", path: ["variants", i, "color"], message: "Unknown colour" });
    if (v.shade && !shadeSlugs.has(v.shade))
      ctx.addIssue({ code: "custom", path: ["variants", i, "shade"], message: "Unknown shade" });
    if (v.size && !p.sizes.includes(v.size))
      ctx.addIssue({ code: "custom", path: ["variants", i, "size"], message: "Unknown size" });
  });
  if (p.images.filter((img) => img.isMain).length > 1) {
    ctx.addIssue({ code: "custom", path: ["images"], message: "Only one main image allowed" });
  }
}

export const productSchema = productObjectSchema.superRefine(refineProduct);

/** What the admin editor / CSV import submit (no id — assigned by the repository). */
export const productInputSchema = productObjectSchema.omit({ id: true }).superRefine(refineProduct);
export type ProductInputData = z.infer<typeof productInputSchema>;

export type Product = z.infer<typeof productSchema>;

/** Price the customer actually pays per unit. */
export function sellingPrice(p: Pick<Product, "pricePaise" | "salePaise">): number {
  return p.salePaise ?? p.pricePaise;
}

export function totalStock(p: Pick<Product, "variants">): number {
  return p.variants.reduce((sum, v) => sum + v.stock, 0);
}

export function findVariant(p: Pick<Product, "variants">, sku: string): ProductVariant | undefined {
  return p.variants.find((v) => v.sku === sku);
}

/** Main image first, then the rest in stored order. */
export function mainImage(p: Pick<Product, "images">): ProductImage | undefined {
  return p.images.find((i) => i.isMain) ?? p.images[0];
}

export const LOW_STOCK_THRESHOLD = 3;
export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";
export function stockStatus(stock: number): StockStatus {
  if (stock <= 0) return "out_of_stock";
  if (stock <= LOW_STOCK_THRESHOLD) return "low_stock";
  return "in_stock";
}
