import { buildVariants, slugify, variantKey } from "../catalog/variants";
import type { FaqItem } from "../schemas/common";
import type {
  Category,
  Product,
  ProductColor,
  ProductImage,
  ProductShade,
  ProductSpec,
  Size,
} from "../schemas/product";

/**
 * Shape of the admin product editor. Human-friendly (rupees as text, one-per-line lists, a stock
 * grid keyed by colour/shade + size) and converted to the strict Product input on the server.
 */
export type ProductFormPayload = {
  name: string;
  slug: string;
  category: Category;
  sku: string;
  price: string;
  salePrice: string;
  shortDescription: string;
  description: string;
  fabric: string;
  fabricComposition: string;
  careInstructions: string;
  specs: ProductSpec[];
  sizes: Size[];
  colors: ProductColor[];
  shades: ProductShade[];
  /** variantKey({color|shade, size}) → stock */
  stock: Record<string, number>;
  ingredients: string;
  howToUse: string;
  skinTypes: string[];
  images: ProductImage[];
  faqs: FaqItem[];
  tags: string;
  seoTitle: string;
  metaDescription: string;
  isFeatured: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  isVisible: boolean;
};

const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

const opt = (text: string) => (text.trim() ? text.trim() : undefined);

/** "1,299" / "₹1299.50" → 129950 paise. Returns NaN for invalid input (schema rejects it). */
export function rupeesToPaise(text: string): number {
  const clean = text.replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return Number.NaN;
  return Math.round(Number(clean) * 100);
}

export function paiseToRupeesInput(paise: number | undefined): string {
  if (paise === undefined) return "";
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

export function emptyProductForm(category: Category = "kurtis"): ProductFormPayload {
  return {
    name: "",
    slug: "",
    category,
    sku: "",
    price: "",
    salePrice: "",
    shortDescription: "",
    description: "",
    fabric: "",
    fabricComposition: "",
    careInstructions: "",
    specs: [],
    sizes: category === "cosmetics" ? [] : ["S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "6XL"],
    colors: [],
    shades: [],
    stock: {},
    ingredients: "",
    howToUse: "",
    skinTypes: [],
    images: [],
    faqs: [],
    tags: "",
    seoTitle: "",
    metaDescription: "",
    isFeatured: false,
    isNew: true,
    isBestSeller: false,
    isVisible: true,
  };
}

export function productToForm(p: Product): ProductFormPayload {
  return {
    name: p.name,
    slug: p.slug,
    category: p.category,
    sku: p.sku,
    price: paiseToRupeesInput(p.pricePaise),
    salePrice: paiseToRupeesInput(p.salePaise),
    shortDescription: p.shortDescription,
    description: p.description,
    fabric: p.fabric ?? "",
    fabricComposition: p.fabricComposition ?? "",
    careInstructions: p.careInstructions.join("\n"),
    specs: p.specs,
    sizes: p.sizes,
    colors: p.colors,
    shades: p.shades,
    stock: Object.fromEntries(p.variants.map((v) => [variantKey(v), v.stock])),
    ingredients: p.ingredients ?? "",
    howToUse: p.howToUse.join("\n"),
    skinTypes: p.skinTypes,
    images: p.images,
    faqs: p.faqs,
    tags: p.tags.join(", "),
    seoTitle: p.seoTitle ?? "",
    metaDescription: p.metaDescription ?? "",
    isFeatured: p.isFeatured,
    isNew: p.isNew,
    isBestSeller: p.isBestSeller,
    isVisible: p.isVisible,
  };
}

/** Convert editor state → candidate product input (validated afterwards with productInputSchema). */
export function formToProductInput(
  f: ProductFormPayload,
  dates: { publishedAt: string; contentUpdatedAt: string },
): Record<string, unknown> {
  const isCosmetic = f.category === "cosmetics";
  const colors = isCosmetic ? [] : f.colors.map((c) => ({ ...c, slug: c.slug || slugify(c.name) }));
  const shades = isCosmetic ? f.shades.map((s) => ({ ...s, slug: s.slug || slugify(s.name) })) : [];
  const sizes = isCosmetic ? [] : f.sizes;
  const sku = f.sku.trim().toUpperCase();
  const sale = f.salePrice.trim() ? rupeesToPaise(f.salePrice) : undefined;
  const colorSlugs = new Set(colors.map((c) => c.slug));
  const shadeSlugs = new Set(shades.map((s) => s.slug));

  return {
    name: f.name,
    slug: f.slug.trim() || slugify(f.name),
    category: f.category,
    sku,
    pricePaise: rupeesToPaise(f.price),
    salePaise: sale,
    shortDescription: f.shortDescription,
    description: f.description,
    fabric: opt(f.fabric),
    fabricComposition: opt(f.fabricComposition),
    careInstructions: lines(f.careInstructions),
    specs: f.specs.filter((s) => s.label.trim() || s.value.trim()),
    sizes,
    colors,
    shades,
    ingredients: isCosmetic ? opt(f.ingredients) : undefined,
    howToUse: isCosmetic ? lines(f.howToUse) : [],
    skinTypes: isCosmetic ? f.skinTypes : [],
    variants: buildVariants({
      baseSku: sku,
      isCosmetic,
      sizes,
      colorSlugs: colors.map((c) => c.slug),
      shadeSlugs: shades.map((s) => s.slug),
      stockFor: (key) => f.stock[key] ?? 0,
    }),
    // Drop colour tags that point at a colour/shade that no longer exists.
    images: f.images.map((img, i) => ({
      ...img,
      color:
        img.color && (colorSlugs.has(img.color) || shadeSlugs.has(img.color))
          ? img.color
          : undefined,
      isMain: f.images.some((x) => x.isMain) ? img.isMain : i === 0,
    })),
    faqs: f.faqs.filter((q) => q.question.trim() || q.answer.trim()),
    tags: f.tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    seoTitle: opt(f.seoTitle),
    metaDescription: opt(f.metaDescription),
    isFeatured: f.isFeatured,
    isNew: f.isNew,
    isBestSeller: f.isBestSeller,
    isVisible: f.isVisible,
    ...dates,
  };
}

/** Default alt text: "<name> in <colour> – <category label>". */
export function defaultAltText(
  name: string,
  swatchName: string | undefined,
  categoryLabel: string,
): string {
  return `${name || "Product"}${swatchName ? ` in ${swatchName}` : ""} – ${categoryLabel}`;
}
