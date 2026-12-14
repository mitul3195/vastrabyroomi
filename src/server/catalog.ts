import "server-only";
import { unstable_cache } from "next/cache";
import { computeFacets, queryProducts, type ProductQuery } from "@/lib/catalog/query";
import { COUPON_REJECTION_MESSAGES, computeTotals } from "@/lib/pricing";
import type { Review } from "@/lib/schemas/misc";
import type { CartLineInput } from "@/lib/schemas/order";
import {
  findVariant,
  mainImage,
  sellingPrice,
  type Category,
  type Product,
} from "@/lib/schemas/product";
import { seedProducts } from "@/seed/products";
import { serverEnv } from "./env";
import { getRepositories } from "./repositories";

/**
 * Read-side catalog service for public pages. Visible products are cached (tag "products",
 * 1h) and filtered in memory with the shared query engine; admin writes call
 * revalidateTag("products") so changes show up immediately.
 */
export const CATALOG_TAGS = { products: "products", reviews: "reviews" } as const;
const ONE_HOUR = 3600;
/**
 * The cache persists on disk across restarts (.next/cache), so the key includes the data source
 * (and Appwrite database): switching DATA_SOURCE must never serve the other source's catalog.
 */
const SOURCE_KEY = `${serverEnv.DATA_SOURCE}:${serverEnv.DATA_SOURCE === "appwrite" ? serverEnv.APPWRITE_DATABASE_ID : "seed"}`;

const getVisibleProducts = unstable_cache(
  async (): Promise<Product[]> => getRepositories().products.listAll(),
  ["catalog-visible-products", SOURCE_KEY],
  { tags: [CATALOG_TAGS.products], revalidate: ONE_HOUR },
);

export async function listProducts(q: ProductQuery) {
  return queryProducts(await getVisibleProducts(), q);
}

export async function getFacets(category?: Category) {
  const all = await getVisibleProducts();
  return computeFacets(category ? all.filter((p) => p.category === category) : all);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  return (await getVisibleProducts()).find((p) => p.slug === slug) ?? null;
}

export async function getAllProductSlugs(): Promise<string[]> {
  return (await getVisibleProducts()).map((p) => p.slug);
}

/** Same category first, then others; never the product itself. */
export async function getRelatedProducts(product: Product, limit = 4): Promise<Product[]> {
  const sameCategory = queryProducts(await getVisibleProducts(), {
    category: product.category,
    excludeIds: [product.id],
    inStockOnly: true,
    pageSize: limit,
  }).items;
  if (sameCategory.length >= limit) return sameCategory;
  const others = queryProducts(await getVisibleProducts(), {
    excludeIds: [product.id, ...sameCategory.map((p) => p.id)],
    inStockOnly: true,
    pageSize: limit - sameCategory.length,
  }).items;
  return [...sameCategory, ...others];
}

/** Products from the sample seed catalog (placeholder artwork, not real photos). */
const SAMPLE_IDS = new Set(seedProducts.map((p) => p.id));
export const isSampleProduct = (p: Pick<Product, "id">) => SAMPLE_IDS.has(p.id);

/** Stable partition: the shop's own products (real photos) before sample products. */
const realFirst = (items: Product[]) => [
  ...items.filter((p) => !isSampleProduct(p)),
  ...items.filter(isSampleProduct),
];

export async function getHomeCollections() {
  const all = await getVisibleProducts();
  return {
    newArrivals: realFirst(queryProducts(all, { isNew: true, sort: "newest", pageSize: 8 }).items),
    bestSellers: realFirst(queryProducts(all, { bestSeller: true, pageSize: 8 }).items),
    featured: realFirst(queryProducts(all, { featured: true, pageSize: 8 }).items),
    /** Products with real photos first — for the hero collage. */
    showcase: realFirst(queryProducts(all, { sort: "newest", pageSize: 24 }).items),
    /** One representative image per category for the category tiles (real photos preferred). */
    categoryCovers: Object.fromEntries(
      (["kurtis", "kurta-sets", "short-kurtas", "cosmetics"] as const).map((c) => {
        const p = realFirst(queryProducts(all, { category: c, pageSize: 24 }).items)[0];
        return [c, p ? mainImage(p) : undefined];
      }),
    ) as Record<Category, ReturnType<typeof mainImage>>,
    gallery: realFirst(all)
      .flatMap((p) => p.images.slice(0, 1).map((img) => ({ img, slug: p.slug, name: p.name })))
      .slice(0, 6),
  };
}

const getApprovedReviews = unstable_cache(
  async (): Promise<Review[]> => getRepositories().reviews.listRecent(200, { approvedOnly: true }),
  ["catalog-approved-reviews", SOURCE_KEY],
  { tags: [CATALOG_TAGS.reviews], revalidate: ONE_HOUR },
);

/**
 * Reviews safe to DISPLAY. Sample reviews are shown only outside production (and are clearly
 * labelled); they are never used for structured data — see `realReviews()`.
 */
export async function getDisplayReviews(productId?: string, limit = 6): Promise<Review[]> {
  const showSamples = process.env.NODE_ENV !== "production";
  return (await getApprovedReviews())
    .filter((r) => (showSamples || !r.isSample) && (!productId || r.productId === productId))
    .slice(0, limit);
}

/** Only genuine reviews — the ONLY input allowed for aggregateRating / review schema. */
export function realReviews(reviews: Review[]): Review[] {
  return reviews.filter((r) => !r.isSample && r.isApproved);
}

/** Genuine, approved reviews for one product (for Product structured data). */
export async function getProductReviewsForSchema(productId: string): Promise<Review[]> {
  return realReviews((await getApprovedReviews()).filter((r) => r.productId === productId));
}

// ---------------- Cart quote ----------------

export type QuotedLine = {
  productId: string;
  variantSku: string;
  qty: number;
  slug: string;
  name: string;
  variantLabel: string;
  image?: { src: string; alt: string };
  unitPricePaise: number;
  mrpPaise: number;
  lineTotalPaise: number;
  availableStock: number;
  /** Problems the customer must resolve before checkout. */
  issue?: "unavailable" | "out_of_stock" | "insufficient_stock";
};

export type CartQuote = {
  lines: QuotedLine[];
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  totalPaise: number;
  /** Present when a coupon code was supplied. */
  coupon?: { code: string; ok: boolean; message: string };
  canCheckout: boolean;
};

export function variantLabel(product: Product, sku: string): string {
  const v = findVariant(product, sku);
  if (!v) return "";
  const color = product.colors.find((c) => c.slug === v.color)?.name;
  const shade = product.shades.find((s) => s.slug === v.shade)?.name;
  return [v.size && `Size ${v.size}`, color, shade && `Shade: ${shade}`]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Price a cart from the DATABASE (fresh, uncached read so stock is current).
 * Client-sent data is only used as references (productId, sku, qty).
 */
export async function quoteCart(
  input: readonly CartLineInput[],
  couponCode?: string,
): Promise<CartQuote> {
  const products = await getRepositories().products.getByIds(input.map((l) => l.productId));
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines: QuotedLine[] = input.map((l) => {
    const p = byId.get(l.productId);
    const v = p ? findVariant(p, l.variantSku) : undefined;
    if (!p || !p.isVisible || !v) {
      return {
        ...l,
        slug: p?.slug ?? "",
        name: p?.name ?? "Item no longer available",
        variantLabel: "",
        unitPricePaise: 0,
        mrpPaise: 0,
        lineTotalPaise: 0,
        availableStock: 0,
        issue: "unavailable",
      };
    }
    const img =
      p.images.find((i) => i.color && (i.color === v.color || i.color === v.shade)) ?? mainImage(p);
    const unit = sellingPrice(p);
    return {
      ...l,
      slug: p.slug,
      name: p.name,
      variantLabel: variantLabel(p, v.sku),
      image: img ? { src: img.thumbSrc, alt: img.alt } : undefined,
      unitPricePaise: unit,
      mrpPaise: p.pricePaise,
      lineTotalPaise: unit * l.qty,
      availableStock: v.stock,
      issue: v.stock <= 0 ? "out_of_stock" : v.stock < l.qty ? "insufficient_stock" : undefined,
    };
  });

  const priced = lines.filter((l) => !l.issue || l.issue === "insufficient_stock");
  const code = couponCode?.trim().toUpperCase() || undefined;
  const coupon = code ? await getRepositories().coupons.getByCode(code) : null;
  const { coupon: evaluation, ...totals } = computeTotals(
    priced.map((l) => ({ unitPricePaise: l.unitPricePaise, qty: l.qty })),
    { coupon, couponCode: code },
  );
  return {
    lines,
    ...totals,
    coupon: evaluation
      ? evaluation.ok
        ? { code: evaluation.code, ok: true, message: `Coupon ${evaluation.code} applied.` }
        : {
            code: evaluation.code,
            ok: false,
            message: COUPON_REJECTION_MESSAGES[evaluation.reason],
          }
      : undefined,
    canCheckout: lines.length > 0 && lines.every((l) => !l.issue),
  };
}
