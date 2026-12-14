import type { MetadataRoute } from "next";
import { absoluteUrl, categories } from "@/config/site";
import { CONTENT_UPDATED } from "@/components/content/blocks";
import { blogPosts } from "@/content/blog/posts";
import { categoryContent } from "@/content/categories";
import { listProducts } from "@/server/catalog";

export const revalidate = 3600;

/** Static, indexable pages (noindex pages — cart, checkout, order, search — are excluded). */
const STATIC_PAGES: {
  path: string;
  priority: number;
  changeFrequency: "daily" | "weekly" | "monthly";
}[] = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/shop", priority: 0.9, changeFrequency: "daily" },
  { path: "/about", priority: 0.5, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
  { path: "/faq", priority: 0.6, changeFrequency: "monthly" },
  { path: "/how-to-order", priority: 0.6, changeFrequency: "monthly" },
  { path: "/how-to-pay-with-upi", priority: 0.6, changeFrequency: "monthly" },
  { path: "/size-guide", priority: 0.6, changeFrequency: "monthly" },
  { path: "/fabric-guide", priority: 0.5, changeFrequency: "monthly" },
  { path: "/shade-guide", priority: 0.5, changeFrequency: "monthly" },
  { path: "/shipping-returns", priority: 0.4, changeFrequency: "monthly" },
  { path: "/track-order", priority: 0.3, changeFrequency: "monthly" },
  { path: "/press-and-citations", priority: 0.3, changeFrequency: "monthly" },
  { path: "/privacy-policy", priority: 0.2, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.2, changeFrequency: "monthly" },
  { path: "/blog", priority: 0.6, changeFrequency: "weekly" },
];

const latest = (dates: string[]) => dates.reduce((a, b) => (a > b ? a : b), CONTENT_UPDATED);

/**
 * sitemap.xml with lastmod from REAL content changes (product contentUpdatedAt, blog updatedAt,
 * category = newest product in it) and an image sitemap (product images) in the same file.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = (await listProducts({ pageSize: 10_000 })).items;
  const newest = latest(products.map((p) => p.contentUpdatedAt));
  const blogLatest = latest(blogPosts.map((p) => p.updatedAt));

  return [
    ...STATIC_PAGES.map((p) => ({
      url: absoluteUrl(p.path === "/" ? "" : p.path).replace(/\/$/, "") || absoluteUrl("/"),
      lastModified:
        p.path === "/" || p.path === "/shop"
          ? newest
          : p.path === "/blog"
            ? blogLatest
            : CONTENT_UPDATED,
      changeFrequency: p.changeFrequency,
      priority: p.priority,
    })),
    ...categories.map((c) => ({
      url: absoluteUrl(`/shop/${c.slug}`),
      lastModified: latest([
        categoryContent[c.slug].updatedAt,
        ...products.filter((p) => p.category === c.slug).map((p) => p.contentUpdatedAt),
      ]),
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...products.map((p) => ({
      url: absoluteUrl(`/product/${p.slug}`),
      lastModified: p.contentUpdatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: p.images.map((i) => (/^https?:\/\//.test(i.src) ? i.src : absoluteUrl(i.src))),
    })),
    ...blogPosts.map((post) => ({
      url: absoluteUrl(`/blog/${post.slug}`),
      lastModified: post.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
