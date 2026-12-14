import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { CatalogListing, resolveCatalogQuery } from "@/components/catalog/catalog-listing";
import { categoryContent } from "@/content/categories";
import {
  isFilteredQuery,
  parseProductSearchParams,
  serializeProductQuery,
} from "@/lib/catalog/query";
import { CATEGORY_SLUGS, type Category } from "@/lib/schemas/product";
import { alternatesFor, metaDescription, NOINDEX, ogImage, pageTitle } from "@/lib/seo";

const isCategory = (s: string): s is Category => (CATEGORY_SLUGS as readonly string[]).includes(s);

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/[locale]/shop/[category]">): Promise<Metadata> {
  const { category } = await params;
  if (!isCategory(category)) return {};
  const c = categoryContent[category];
  const query = parseProductSearchParams(await searchParams);
  const filtered = isFilteredQuery(query);
  const page = query.page ?? 1;
  const base = `/shop/${category}`;
  return {
    title: pageTitle(page > 1 ? `${c.h1} – Page ${page}` : c.metaTitle),
    description: metaDescription(c.metaDescription),
    alternates: alternatesFor(filtered ? base : `${base}${serializeProductQuery({ page })}`),
    robots: filtered ? NOINDEX : undefined,
    openGraph: {
      title: c.metaTitle,
      description: c.metaDescription,
      url: base,
      images: [ogImage(`/og/category/${category}`, c.h1)],
    },
    twitter: { card: "summary_large_image", images: [`/og/category/${category}`] },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: PageProps<"/[locale]/shop/[category]">) {
  const { locale, category } = await params;
  setRequestLocale(locale);
  if (!isCategory(category)) notFound();
  const basePath = `/shop/${category}`;
  const query = resolveCatalogQuery(basePath, await searchParams);
  const c = categoryContent[category];
  return (
    <CatalogListing
      basePath={basePath}
      category={category}
      query={query}
      title={c.h1}
      lede={c.lede}
      content={c}
      crumbs={[
        { name: "Home", href: "/" },
        { name: "Shop", href: "/shop" },
        { name: c.name, href: basePath },
      ]}
    />
  );
}
