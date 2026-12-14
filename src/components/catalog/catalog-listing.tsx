import { SlidersHorizontal, X } from "lucide-react";
import { redirect } from "next/navigation";
import { Breadcrumbs, type Crumb } from "@/components/common/breadcrumbs";
import { FaqList } from "@/components/common/faq-list";
import { KeyFacts } from "@/components/common/key-facts";
import { ProductGrid } from "@/components/product/product-card";
import type { CategoryContent } from "@/content/categories";
import {
  isFilteredQuery,
  parseProductSearchParams,
  rawQueryString,
  serializeProductQuery,
  type ProductQuery,
} from "@/lib/catalog/query";
import { formatDate, formatINR } from "@/lib/format";
import type { Category } from "@/lib/schemas/product";
import { getFacets, listProducts } from "@/server/catalog";
import { JsonLd } from "@/components/seo/json-ld";
import { faqPageJsonLd, itemListJsonLd } from "@/lib/jsonld";
import { Filters } from "./filters";
import { Pagination } from "./pagination";
import { SortSelect } from "./sort-select";

type SearchParams = Record<string, string | string[] | undefined>;

/** Parse + canonicalise. Redirects messy URLs (from the no-JS form) to their clean equivalent. */
export function resolveCatalogQuery(basePath: string, searchParams: SearchParams): ProductQuery {
  const { category: _ignored, ...rest } = searchParams;
  const query = parseProductSearchParams(rest);
  const canonical = serializeProductQuery(query);
  if (rawQueryString(rest) !== canonical) redirect(`${basePath}${canonical}`);
  return query;
}

function chipLinks(basePath: string, q: ProductQuery) {
  const chips: { label: string; href: string }[] = [];
  const without = (patch: Partial<ProductQuery>) =>
    `${basePath}${serializeProductQuery({ ...q, ...patch, page: undefined })}`;
  q.sizes?.forEach((s) =>
    chips.push({ label: `Size ${s}`, href: without({ sizes: q.sizes!.filter((x) => x !== s) }) }),
  );
  q.colors?.forEach((c) =>
    chips.push({
      label: c.replace(/-/g, " "),
      href: without({ colors: q.colors!.filter((x) => x !== c) }),
    }),
  );
  q.fabrics?.forEach((f) =>
    chips.push({ label: f, href: without({ fabrics: q.fabrics!.filter((x) => x !== f) }) }),
  );
  if (q.minPricePaise !== undefined)
    chips.push({
      label: `Min ${formatINR(q.minPricePaise)}`,
      href: without({ minPricePaise: undefined }),
    });
  if (q.maxPricePaise !== undefined)
    chips.push({
      label: `Max ${formatINR(q.maxPricePaise)}`,
      href: without({ maxPricePaise: undefined }),
    });
  return chips;
}

export async function CatalogListing({
  basePath,
  category,
  query,
  title,
  lede,
  crumbs,
  content,
}: {
  basePath: string;
  category?: Category;
  query: ProductQuery;
  title: string;
  lede: string;
  crumbs: Crumb[];
  content?: CategoryContent;
}) {
  const [page, facets] = await Promise.all([
    listProducts({ ...query, category }),
    getFacets(category),
  ]);
  const filtered = isFilteredQuery(query);
  const chips = chipLinks(basePath, query);
  const filterCount = chips.length;
  const hiddenForSort: Record<string, string> = Object.fromEntries(
    new URLSearchParams(
      serializeProductQuery({ ...query, sort: undefined, page: undefined }).slice(1),
    ),
  );
  const showLongContent = content && !filtered && page.page === 1;

  return (
    <div className="container-page py-6 md:py-10">
      {/* Structured data only on the indexable (unfiltered) view; FAQ only where the FAQs are visible. */}
      {!filtered && (
        <JsonLd
          data={[
            itemListJsonLd(page.items, title),
            showLongContent ? faqPageJsonLd(content.faqs) : null,
          ]}
        />
      )}
      <Breadcrumbs items={crumbs} />
      <header className="mt-4 max-w-3xl">
        <h1 className="text-3xl font-semibold text-primary md:text-4xl">{title}</h1>
        <p className="mt-2 text-muted-foreground md:text-lg">{lede}</p>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[16rem_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">
          <Filters facets={facets} query={query} action={basePath} idPrefix="d" />
        </aside>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" role="status">
              {page.total} {page.total === 1 ? "product" : "products"}
              {page.totalPages > 1 && ` · page ${page.page} of ${page.totalPages}`}
            </p>
            <SortSelect action={basePath} value={query.sort ?? "featured"} hidden={hiddenForSort} />
          </div>

          <details className="group mt-4 rounded-xl border bg-card lg:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 font-medium [&::-webkit-details-marker]:hidden">
              <SlidersHorizontal className="size-5" aria-hidden />
              Filters{filterCount > 0 && ` (${filterCount})`}
            </summary>
            <div className="border-t p-4">
              <Filters facets={facets} query={query} action={basePath} idPrefix="m" />
            </div>
          </details>

          {chips.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Active filters">
              {chips.map((c) => (
                <li key={c.href + c.label}>
                  <a
                    href={c.href}
                    className="inline-flex min-h-9 items-center gap-1 rounded-full bg-secondary px-3 text-sm capitalize hover:bg-accent"
                  >
                    {c.label}
                    <X className="size-3.5" aria-hidden />
                    <span className="sr-only">(remove filter)</span>
                  </a>
                </li>
              ))}
              <li>
                <a
                  href={basePath}
                  className="inline-flex min-h-9 items-center px-2 text-sm text-primary underline"
                >
                  Clear all
                </a>
              </li>
            </ul>
          )}

          <div className="mt-6">
            {page.items.length > 0 ? (
              <ProductGrid products={page.items} priorityCount={2} headingLevel="h2" />
            ) : (
              <div className="rounded-xl border bg-card p-10 text-center">
                <p className="text-lg font-medium">No products match these filters.</p>
                <a href={basePath} className="mt-3 inline-block text-primary underline">
                  Clear filters
                </a>
              </div>
            )}
            <Pagination
              basePath={basePath}
              query={query}
              page={page.page}
              totalPages={page.totalPages}
            />
          </div>
        </div>
      </div>

      {showLongContent && <CategoryContentBlock content={content} />}
    </div>
  );
}

function CategoryContentBlock({ content }: { content: CategoryContent }) {
  return (
    <div className="mt-16 grid gap-10 lg:grid-cols-[1fr_22rem]">
      <article className="max-w-3xl">
        <section aria-labelledby="definition">
          <h2 id="definition" className="text-2xl font-semibold">
            {content.definition.question}
          </h2>
          <p className="mt-3 text-lg leading-relaxed">{content.definition.answer}</p>
        </section>
        <section aria-labelledby="about-category" className="mt-10">
          <h2 id="about-category" className="text-2xl font-semibold">
            Shop {content.name.toLowerCase()} online
          </h2>
          {content.intro.map((p) => (
            <p key={p.slice(0, 32)} className="mt-3 leading-relaxed text-muted-foreground">
              {p}
            </p>
          ))}
        </section>
        <section aria-labelledby="buying-guide" className="mt-10">
          <h2 id="buying-guide" className="text-2xl font-semibold">
            {content.buyingGuide.heading}
          </h2>
          <ol className="mt-4 space-y-3">
            {content.buyingGuide.points.map((pt, i) => (
              <li key={pt.title} className="flex gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                  {i + 1}
                </span>
                <p>
                  <strong className="font-semibold">{pt.title}.</strong>{" "}
                  <span className="text-muted-foreground">{pt.text}</span>
                </p>
              </li>
            ))}
          </ol>
        </section>
        <section aria-labelledby="category-faq" className="mt-10">
          <h2 id="category-faq" className="mb-4 text-2xl font-semibold">
            {content.name}: frequently asked questions
          </h2>
          <FaqList faqs={content.faqs} />
        </section>
        <p className="mt-6 text-sm text-muted-foreground">
          Last updated {formatDate(content.updatedAt)}
        </p>
      </article>
      <div className="lg:pt-2">
        <KeyFacts facts={content.keyFacts} title={`${content.name}: key facts`} />
      </div>
    </div>
  );
}
