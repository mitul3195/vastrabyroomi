import { beforeEach, describe, expect, it } from "vitest";
import {
  computeFacets,
  isFilteredQuery,
  parseProductSearchParams,
  queryProducts,
} from "@/lib/catalog/query";
import { couponSchema, reviewSchema } from "@/lib/schemas/misc";
import { productSchema, sellingPrice, totalStock } from "@/lib/schemas/product";
import { seedCoupons, seedReviews } from "@/seed/misc";
import { seedProducts } from "@/seed/products";
import { createMemoryRepositories, resetMemoryStore } from "@/server/repositories/memory";
import { ConflictError } from "@/server/repositories/types";

describe("seed data", () => {
  it("has 12 valid products, 3 per category, unique slugs and SKUs", () => {
    expect(seedProducts).toHaveLength(12);
    for (const p of seedProducts) {
      const r = productSchema.safeParse(p);
      expect(r.success, `${p.slug}: ${r.success ? "" : JSON.stringify(r.error.issues)}`).toBe(true);
    }
    for (const c of ["kurtis", "kurta-sets", "short-kurtas", "cosmetics"]) {
      expect(seedProducts.filter((p) => p.category === c)).toHaveLength(3);
    }
    expect(new Set(seedProducts.map((p) => p.slug)).size).toBe(12);
    const skus = seedProducts.flatMap((p) => p.variants.map((v) => v.sku));
    expect(new Set(skus).size).toBe(skus.length);
  });
  it("every product has one main image, alt text and an image per colour/shade", () => {
    for (const p of seedProducts) {
      expect(p.images.filter((i) => i.isMain)).toHaveLength(1);
      expect(p.images.every((i) => i.alt.length > 5)).toBe(true);
      expect(p.images.length).toBe(p.colors.length + p.shades.length);
    }
  });
  it("sample reviews are flagged and coupons are valid", () => {
    expect(seedReviews).toHaveLength(3);
    expect(seedReviews.every((r) => r.isSample && reviewSchema.safeParse(r).success)).toBe(true);
    expect(seedCoupons.every((c) => couponSchema.safeParse(c).success)).toBe(true);
  });
});

describe("catalog query", () => {
  it("parses crawlable search params and drops junk", () => {
    const q = parseProductSearchParams({
      size: "m,xl,zz",
      color: ["Maroon"],
      min: "500",
      max: "abc",
      sort: "bogus",
      page: "2",
    });
    expect(q).toMatchObject({
      sizes: ["M", "XL"],
      colors: ["maroon"],
      minPricePaise: 500_00,
      maxPricePaise: undefined,
      sort: undefined,
      page: 2,
    });
  });
  it("flags filtered queries for noindex, but not plain pagination", () => {
    expect(isFilteredQuery({ page: 3 })).toBe(false);
    expect(isFilteredQuery({ sizes: ["M"] })).toBe(true);
    expect(isFilteredQuery({ sort: "price-asc" })).toBe(true);
  });
  it("filters by category and price and sorts ascending", () => {
    const page = queryProducts(seedProducts, {
      category: "kurtis",
      sort: "price-asc",
      maxPricePaise: 1200_00,
    });
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.every((p) => p.category === "kurtis" && sellingPrice(p) <= 1200_00)).toBe(
      true,
    );
    const prices = page.items.map(sellingPrice);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });
  it("size filter only matches sizes that are in stock", () => {
    const p = structuredClone(seedProducts[0]!);
    p.variants.forEach((v) => {
      if (v.size === "M") v.stock = 0;
    });
    expect(queryProducts([p], { sizes: ["M"] }).total).toBe(0);
    expect(queryProducts([p], { sizes: ["M", "L"] }).total).toBe(
      p.variants.some((v) => v.size === "L" && v.stock > 0) ? 1 : 0,
    );
  });
  it("searches across name, tags and colours", () => {
    expect(queryProducts(seedProducts, { search: "office" }).items.map((p) => p.slug)).toContain(
      "cotton-printed-straight-kurti",
    );
    expect(queryProducts(seedProducts, { search: "berry wine" }).items.map((p) => p.slug)).toEqual([
      "long-wear-matte-liquid-lipstick",
    ]);
  });
  it("paginates and clamps out-of-range pages", () => {
    const page = queryProducts(seedProducts, { pageSize: 5, page: 99 });
    expect(page).toMatchObject({ total: 12, totalPages: 3, page: 3 });
    expect(page.items).toHaveLength(2);
  });
  it("computes facets", () => {
    const f = computeFacets(seedProducts.filter((p) => p.category === "kurtis"));
    expect(f.sizes).toEqual(["S", "M", "L", "XL", "XXL"]);
    expect(f.fabrics.map((x) => x.label)).toEqual(["Cotton", "Georgette", "Rayon"]);
    expect(f.priceRangePaise).toEqual({ min: 899_00, max: 1699_00 });
  });
});

describe("memory repositories", () => {
  beforeEach(() => resetMemoryStore());
  const repos = createMemoryRepositories();

  it("hides invisible products unless asked", async () => {
    const p = (await repos.products.listAll())[0]!;
    await repos.products.update(p.id, { isVisible: false });
    expect(await repos.products.getBySlug(p.slug)).toBeNull();
    expect(await repos.products.getBySlug(p.slug, { includeHidden: true })).not.toBeNull();
  });
  it("adjusts stock atomically and refuses negative stock", async () => {
    const p = seedProducts[0]!;
    const v = p.variants.find((x) => x.stock > 0)!;
    await repos.products.adjustStock([{ productId: p.id, sku: v.sku, delta: -1 }]);
    const after = (await repos.products.getById(p.id))!;
    expect(after.variants.find((x) => x.sku === v.sku)!.stock).toBe(v.stock - 1);
    await expect(
      repos.products.adjustStock([{ productId: p.id, sku: v.sku, delta: -9999 }]),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(totalStock((await repos.products.getById(p.id))!)).toBe(totalStock(p) - 1);
  });
  it("counter increments per key", async () => {
    expect(await repos.counters.next("order-20261129")).toBe(1);
    expect(await repos.counters.next("order-20261129")).toBe(2);
    expect(await repos.counters.next("order-20261130")).toBe(1);
  });
  it("enforces coupon usage limits", async () => {
    const c = await repos.coupons.create({
      code: "ONCE",
      type: "flat",
      value: 100,
      minOrderPaise: 0,
      usedCount: 0,
      usageLimit: 1,
      isActive: true,
    });
    await repos.coupons.incrementUsage(c.id);
    await expect(repos.coupons.incrementUsage(c.id)).rejects.toBeInstanceOf(ConflictError);
  });
});
