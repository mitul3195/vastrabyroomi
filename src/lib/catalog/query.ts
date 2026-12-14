import { z } from "zod";
import type { Page } from "../schemas/common";
import {
  CATEGORY_SLUGS,
  SIZES,
  sellingPrice,
  totalStock,
  type Product,
  type Size,
} from "../schemas/product";
import { SORT_LABELS, SORT_OPTIONS, type SortOption } from "./sort";

export { SORT_LABELS, SORT_OPTIONS, type SortOption };

/**
 * Catalog filtering/sorting shared by every repository adapter.
 * The catalog is small (hundreds of products), so adapters load the candidate set
 * (e.g. visible products in a category) and this pure function does the rest — one tested
 * implementation instead of one per backend. Revisit if the catalog grows past ~2,000 products.
 */

export const DEFAULT_PAGE_SIZE = 12;

export type ProductQuery = {
  category?: Product["category"];
  sizes?: Size[];
  colors?: string[];
  fabrics?: string[];
  minPricePaise?: number;
  maxPricePaise?: number;
  search?: string;
  featured?: boolean;
  isNew?: boolean;
  bestSeller?: boolean;
  inStockOnly?: boolean;
  excludeIds?: string[];
  sort?: SortOption;
  page?: number;
  pageSize?: number;
  includeHidden?: boolean;
};

const list = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) =>
    (Array.isArray(v) ? v : v ? v.split(",") : [])
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  );

/** Whole rupees; empty strings (from a no-JS GET form) mean "not set". */
const rupees = z.preprocess(
  (v) => (v === "" || v === undefined ? undefined : v),
  z.coerce.number().int().min(0).max(1_000_000).optional().catch(undefined),
);

/**
 * Parse URL search params (crawlable filter URLs) into a ProductQuery.
 * Invalid values are dropped rather than throwing, so bad URLs still render.
 * Prices in the URL are whole rupees (?min=500&max=1500).
 */
export const productSearchParamsSchema = z
  .object({
    category: z.enum(CATEGORY_SLUGS).optional().catch(undefined),
    size: list,
    color: list,
    fabric: list,
    min: rupees,
    max: rupees,
    q: z.string().trim().max(80).optional().catch(undefined),
    sort: z.enum(SORT_OPTIONS).optional().catch(undefined),
    page: z.coerce.number().int().min(1).max(500).optional().catch(undefined),
  })
  .transform((p): ProductQuery => ({
    category: p.category,
    sizes: p.size
      .map((s) => s.toUpperCase())
      .filter((s): s is Size => (SIZES as readonly string[]).includes(s)),
    colors: p.color,
    fabrics: p.fabric,
    minPricePaise: p.min !== undefined ? p.min * 100 : undefined,
    maxPricePaise: p.max !== undefined ? p.max * 100 : undefined,
    search: p.q || undefined,
    sort: p.sort,
    page: p.page,
  }));

export function parseProductSearchParams(
  params: Record<string, string | string[] | undefined>,
): ProductQuery {
  return productSearchParamsSchema.parse(params);
}

/**
 * Canonical query-string for a ProductQuery: stable key order, comma-joined lists, defaults
 * omitted (page 1, featured sort). Used for filter/pagination links and to redirect messy URLs
 * (e.g. `?min=&size=M&size=L` from a no-JS form) to one clean, crawlable URL.
 */
export function serializeProductQuery(
  q: ProductQuery,
  opts: { includeCategory?: boolean } = {},
): string {
  const params = new URLSearchParams();
  if (opts.includeCategory && q.category) params.set("category", q.category);
  if (q.search) params.set("q", q.search);
  if (q.sizes?.length) params.set("size", [...new Set(q.sizes)].join(","));
  if (q.colors?.length) params.set("color", [...new Set(q.colors)].join(","));
  if (q.fabrics?.length) params.set("fabric", [...new Set(q.fabrics)].join(","));
  if (q.minPricePaise !== undefined) params.set("min", String(Math.floor(q.minPricePaise / 100)));
  if (q.maxPricePaise !== undefined) params.set("max", String(Math.floor(q.maxPricePaise / 100)));
  if (q.sort && q.sort !== "featured") params.set("sort", q.sort);
  if (q.page && q.page > 1) params.set("page", String(q.page));
  const s = params.toString().replace(/%2C/g, ",");
  return s ? `?${s}` : "";
}

/** Flatten Next.js searchParams into the raw query string the browser sent (for comparison). */
export function rawQueryString(params: Record<string, string | string[] | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    for (const item of Array.isArray(v) ? v : v === undefined ? [] : [v]) sp.append(k, item);
  }
  const s = sp.toString().replace(/%2C/g, ",");
  return s ? `?${s}` : "";
}

/** True when the query narrows results beyond category/page — such URLs are noindex. */
export function isFilteredQuery(q: ProductQuery): boolean {
  return Boolean(
    q.sizes?.length ||
    q.colors?.length ||
    q.fabrics?.length ||
    q.minPricePaise !== undefined ||
    q.maxPricePaise !== undefined ||
    q.search ||
    (q.sort && q.sort !== "featured"),
  );
}

function normalise(s: string): string {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function matchesSearch(p: Product, term: string): boolean {
  const words = normalise(term).split(/\s+/).filter(Boolean);
  const haystack = normalise(
    [
      p.name,
      p.category,
      p.fabric ?? "",
      p.shortDescription,
      ...p.tags,
      ...p.colors.map((c) => c.name),
      ...p.shades.map((s) => s.name),
    ].join(" "),
  );
  return words.every((w) => haystack.includes(w));
}

export function filterProducts(products: readonly Product[], q: ProductQuery): Product[] {
  const exclude = new Set(q.excludeIds ?? []);
  return products.filter((p) => {
    if (!q.includeHidden && !p.isVisible) return false;
    if (exclude.has(p.id)) return false;
    if (q.category && p.category !== q.category) return false;
    if (q.featured && !p.isFeatured) return false;
    if (q.isNew && !p.isNew) return false;
    if (q.bestSeller && !p.isBestSeller) return false;
    if (q.sizes?.length) {
      // A size matches only if a variant in that size is in stock.
      const available = new Set(p.variants.filter((v) => v.stock > 0 && v.size).map((v) => v.size));
      if (!q.sizes.some((s) => available.has(s))) return false;
    }
    if (q.colors?.length) {
      const slugs = new Set([...p.colors.map((c) => c.slug), ...p.shades.map((s) => s.slug)]);
      if (!q.colors.some((c) => slugs.has(c))) return false;
    }
    if (q.fabrics?.length) {
      if (!p.fabric || !q.fabrics.includes(p.fabric.toLowerCase())) return false;
    }
    const price = sellingPrice(p);
    if (q.minPricePaise !== undefined && price < q.minPricePaise) return false;
    if (q.maxPricePaise !== undefined && price > q.maxPricePaise) return false;
    if (q.inStockOnly && totalStock(p) <= 0) return false;
    if (q.search && !matchesSearch(p, q.search)) return false;
    return true;
  });
}

export function sortProducts(products: Product[], sort: SortOption = "featured"): Product[] {
  const byDateDesc = (a: Product, b: Product) => b.publishedAt.localeCompare(a.publishedAt);
  const sorted = [...products];
  switch (sort) {
    case "price-asc":
      return sorted.sort((a, b) => sellingPrice(a) - sellingPrice(b) || byDateDesc(a, b));
    case "price-desc":
      return sorted.sort((a, b) => sellingPrice(b) - sellingPrice(a) || byDateDesc(a, b));
    case "newest":
      return sorted.sort(byDateDesc);
    case "featured":
    default: {
      // Featured & best-sellers first, out-of-stock last, then newest.
      const score = (p: Product) =>
        (p.isFeatured ? 4 : 0) +
        (p.isBestSeller ? 2 : 0) +
        (p.isNew ? 1 : 0) -
        (totalStock(p) > 0 ? 0 : 10);
      return sorted.sort((a, b) => score(b) - score(a) || byDateDesc(a, b));
    }
  }
}

export function paginate<T>(items: readonly T[], page = 1, pageSize = DEFAULT_PAGE_SIZE): Page<T> {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page: current,
    pageSize,
    totalPages,
  };
}

export function queryProducts(products: readonly Product[], q: ProductQuery): Page<Product> {
  return paginate(sortProducts(filterProducts(products, q), q.sort), q.page, q.pageSize);
}

export type Facets = {
  sizes: Size[];
  colors: { slug: string; name: string; hex: string; count: number }[];
  fabrics: { value: string; label: string; count: number }[];
  priceRangePaise: { min: number; max: number } | null;
};

/** Filter options available within a candidate set (e.g. one category). */
export function computeFacets(products: readonly Product[]): Facets {
  const visible = products.filter((p) => p.isVisible);
  const sizes = new Set<Size>();
  const colors = new Map<string, { slug: string; name: string; hex: string; count: number }>();
  const fabrics = new Map<string, { value: string; label: string; count: number }>();
  let min = Infinity;
  let max = -Infinity;
  for (const p of visible) {
    p.sizes.forEach((s) => sizes.add(s));
    for (const c of [...p.colors, ...p.shades]) {
      const existing = colors.get(c.slug);
      if (existing) existing.count++;
      else colors.set(c.slug, { slug: c.slug, name: c.name, hex: c.hex, count: 1 });
    }
    if (p.fabric) {
      const key = p.fabric.toLowerCase();
      const existing = fabrics.get(key);
      if (existing) existing.count++;
      else fabrics.set(key, { value: key, label: p.fabric, count: 1 });
    }
    const price = sellingPrice(p);
    min = Math.min(min, price);
    max = Math.max(max, price);
  }
  return {
    sizes: SIZES.filter((s) => sizes.has(s)),
    colors: [...colors.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    fabrics: [...fabrics.values()].sort((a, b) => a.label.localeCompare(b.label)),
    priceRangePaise: visible.length ? { min, max } : null,
  };
}
