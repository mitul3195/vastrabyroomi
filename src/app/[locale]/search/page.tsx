import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SearchForm } from "@/components/common/search-form";
import { ProductGrid } from "@/components/product/product-card";
import { Pagination } from "@/components/catalog/pagination";
import { categories } from "@/config/site";
import { parseProductSearchParams } from "@/lib/catalog/query";
import { listProducts } from "@/server/catalog";

// Internal search results are never indexed (thin/duplicate content).
export const metadata: Metadata = {
  title: "Search",
  robots: { index: false, follow: true },
  alternates: { canonical: "/search" },
};

export default async function SearchPage({ params, searchParams }: PageProps<"/[locale]/search">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const query = parseProductSearchParams({ q: sp.q, page: sp.page });
  const results = query.search ? await listProducts(query) : null;

  return (
    <div className="container-page py-8 md:py-12">
      <h1 className="text-3xl font-semibold text-primary md:text-4xl">
        {query.search ? `Results for “${query.search}”` : "Search"}
      </h1>
      <div className="mt-6">
        <SearchForm defaultValue={query.search} autoFocus={!query.search} />
      </div>

      {results && (
        <div className="mt-8">
          <p role="status" className="mb-6 text-sm text-muted-foreground">
            {results.total} {results.total === 1 ? "product" : "products"} found
          </p>
          {results.items.length > 0 ? (
            <>
              <ProductGrid products={results.items} headingLevel="h2" />
              <Pagination
                basePath="/search"
                query={query}
                page={results.page}
                totalPages={results.totalPages}
              />
            </>
          ) : (
            <p>No products match your search. Try a different word, or browse a category below.</p>
          )}
        </div>
      )}

      <section aria-labelledby="browse" className="mt-12">
        <h2 id="browse" className="text-xl font-semibold">
          Browse categories
        </h2>
        <ul className="mt-4 flex flex-wrap gap-3">
          {categories.map((c) => (
            <li key={c.slug}>
              <Link
                href={`/shop/${c.slug}`}
                className="inline-flex min-h-11 items-center rounded-full border px-4 hover:border-primary"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
