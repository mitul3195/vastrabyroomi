import "server-only";
import { absoluteUrl, siteConfig } from "@/config/site";
import { GOOGLE_PRODUCT_CATEGORY } from "@/config/seo";
import { categoryContent } from "@/content/categories";
import { paiseToRupeeString } from "@/lib/format";
import type { Product } from "@/lib/schemas/product";

/**
 * Google Merchant Center feed (RSS 2.0 + g: namespace). One <item> per variant (size × colour or
 * shade) grouped by item_group_id = base SKU, as Google requires for apparel variants.
 * Shipping and returns are best configured in Merchant Center itself (see SEO-CHECKLIST.md).
 */
const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const abs = (u: string) => (/^https?:\/\//.test(u) ? u : absoluteUrl(u));
const tag = (name: string, value: string | undefined) =>
  value ? `      <g:${name}>${esc(value)}</g:${name}>` : "";

export function variantItems(p: Product): string[] {
  const isApparel = p.category !== "cosmetics";
  const description = p.description.replace(/\s+/g, " ").slice(0, 5000);
  return p.variants.map((v) => {
    const color = p.colors.find((c) => c.slug === v.color);
    const shade = p.shades.find((s) => s.slug === v.shade);
    const swatch = color ?? shade;
    const imgs = [
      ...p.images.filter((i) => swatch && i.color === swatch.slug),
      ...p.images.filter((i) => !swatch || i.color !== swatch.slug),
    ];
    const link = absoluteUrl(`/product/${p.slug}${swatch ? `?color=${swatch.slug}` : ""}`);
    const title = [p.name, swatch?.name, v.size && `Size ${v.size}`]
      .filter(Boolean)
      .join(" – ")
      .slice(0, 150);
    return [
      "    <item>",
      tag("id", v.sku),
      tag("item_group_id", p.variants.length > 1 ? p.sku : undefined),
      `      <title>${esc(title)}</title>`,
      `      <description>${esc(description)}</description>`,
      `      <link>${esc(link)}</link>`,
      tag("image_link", imgs[0] ? abs(imgs[0].src) : undefined),
      ...imgs.slice(1, 10).map((i) => tag("additional_image_link", abs(i.src))),
      tag("availability", v.stock > 0 ? "in_stock" : "out_of_stock"),
      tag("price", `${paiseToRupeeString(p.pricePaise)} INR`),
      tag(
        "sale_price",
        p.salePaise !== undefined ? `${paiseToRupeeString(p.salePaise)} INR` : undefined,
      ),
      tag("brand", siteConfig.name),
      tag("condition", "new"),
      tag("identifier_exists", "no"),
      tag("mpn", v.sku),
      tag("google_product_category", GOOGLE_PRODUCT_CATEGORY[p.category]),
      tag("product_type", `${categoryContent[p.category].name}${p.fabric ? ` > ${p.fabric}` : ""}`),
      tag("color", swatch?.name),
      tag("size", v.size),
      tag("size_system", isApparel && v.size ? "IN" : undefined),
      tag("gender", "female"),
      tag("age_group", "adult"),
      tag("material", isApparel ? p.fabric : undefined),
      "    </item>",
    ]
      .filter(Boolean)
      .join("\n");
  });
}

export function buildMerchantFeed(products: Product[]): string {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">`,
    "  <channel>",
    `    <title>${esc(siteConfig.name)}</title>`,
    `    <link>${esc(siteConfig.url)}</link>`,
    `    <description>${esc(siteConfig.description)}</description>`,
    ...products.filter((p) => p.isVisible).flatMap(variantItems),
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
