import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { CatalogListing, resolveCatalogQuery } from "@/components/catalog/catalog-listing";
import {
  isFilteredQuery,
  parseProductSearchParams,
  serializeProductQuery,
} from "@/lib/catalog/query";
import { alternatesFor, NOINDEX, pageTitle } from "@/lib/seo";

export async function generateMetadata({
  searchParams,
}: PageProps<"/[locale]/shop">): Promise<Metadata> {
  const query = parseProductSearchParams(await searchParams);
  const filtered = isFilteredQuery(query);
  const page = query.page ?? 1;
  return {
    title: pageTitle(
      page > 1
        ? `Shop Kurtis, Kurta Sets & Cosmetics – Page ${page}`
        : "Shop Kurtis, Kurta Sets & Cosmetics",
    ),
    description:
      "Shop all kurtis, 3-piece kurta sets, short kurtas and cosmetics from Vastra By RooMi. Sizes S–6XL, UPI payment, order confirmation on WhatsApp.",
    // Filtered/sorted views canonicalise to /shop and are noindex; pages 2+ are self-canonical.
    alternates: alternatesFor(filtered ? "/shop" : `/shop${serializeProductQuery({ page })}`),
    robots: filtered ? NOINDEX : undefined,
  };
}

export default async function ShopPage({ params, searchParams }: PageProps<"/[locale]/shop">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const query = resolveCatalogQuery("/shop", await searchParams);
  return (
    <CatalogListing
      basePath="/shop"
      query={query}
      title="Shop all"
      lede="Kurtis, 3-piece kurta sets, short kurtas and cosmetics — pay with UPI and confirm your order on WhatsApp."
      crumbs={[
        { name: "Home", href: "/" },
        { name: "Shop", href: "/shop" },
      ]}
    />
  );
}
