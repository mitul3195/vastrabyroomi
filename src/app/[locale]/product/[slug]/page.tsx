import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { FaqList } from "@/components/common/faq-list";
import { PlainText } from "@/components/common/plain-text";
import { SectionHeading } from "@/components/common/section-heading";
import { TrustBadges } from "@/components/common/trust-badges";
import { Gallery } from "@/components/product/gallery";
import { Price } from "@/components/product/price";
import { ProductGrid } from "@/components/product/product-card";
import { PurchasePanel, type PurchaseProduct } from "@/components/product/purchase-panel";
import { ReviewsList } from "@/components/product/reviews-list";
import { SelectionProvider } from "@/components/product/selection";
import { SizeChartTable } from "@/components/product/size-chart-table";
import { categoryContent } from "@/content/categories";
import { storeFaqs } from "@/content/faqs";
import { absoluteUrl } from "@/config/site";
import { formatDate } from "@/lib/format";
import { sellingPrice, type Product } from "@/lib/schemas/product";
import { TrackOnMount } from "@/components/analytics/analytics";
import { gaItem } from "@/lib/analytics";
import { alternatesFor, metaDescription, ogImage, pageTitle } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";
import { faqPageJsonLd, productJsonLd } from "@/lib/jsonld";
import {
  getAllProductSlugs,
  getDisplayReviews,
  getProductReviewsForSchema,
  getProductBySlug,
  getRelatedProducts,
} from "@/server/catalog";

export const revalidate = 3600;

export async function generateStaticParams() {
  return (await getAllProductSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/product/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Product not found", robots: { index: false } };
  const description = metaDescription(p.metaDescription ?? p.shortDescription);
  return {
    title: pageTitle(p.seoTitle ?? p.name),
    description,
    alternates: alternatesFor(`/product/${p.slug}`),
    openGraph: {
      type: "website",
      title: p.seoTitle ?? p.name,
      description,
      url: `/product/${p.slug}`,
      images: [ogImage(`/og/product/${p.slug}`, p.name)],
    },
    twitter: { card: "summary_large_image", images: [`/og/product/${p.slug}`] },
  };
}

function toPurchaseProduct(p: Product): PurchaseProduct {
  return {
    id: p.id,
    name: p.name,
    url: absoluteUrl(`/product/${p.slug}`),
    isCosmetic: p.category === "cosmetics",
    category: p.category,
    pricePaise: sellingPrice(p),
    sizes: p.sizes,
    colors: p.colors,
    shades: p.shades,
    variants: p.variants,
  };
}

export default async function ProductPage({ params }: PageProps<"/[locale]/product/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const p = await getProductBySlug(slug);
  if (!p) notFound();

  const [related, reviews] = await Promise.all([
    getRelatedProducts(p, 4),
    getDisplayReviews(p.id, 6),
  ]);
  const cat = categoryContent[p.category];
  const isCosmetic = p.category === "cosmetics";
  const swatches = isCosmetic ? p.shades : p.colors;
  const firstInStock = swatches.find((s) =>
    p.variants.some((v) => (v.color === s.slug || v.shade === s.slug) && v.stock > 0),
  );
  const faqs = [...p.faqs, ...(isCosmetic ? [] : [storeFaqs.returns]), storeFaqs.delivery].filter(
    (f, i, all) => all.findIndex((x) => x.question === f.question) === i,
  );

  // Structured data uses ALL approved reviews (productJsonLd drops sample/unapproved ones itself).
  const schemaReviews = await getProductReviewsForSchema(p.id);

  return (
    <div className="container-page py-6 md:py-10">
      <JsonLd data={[productJsonLd(p, schemaReviews), faqPageJsonLd(faqs)]} />
      <TrackOnMount
        event="view_item"
        params={{
          value: sellingPrice(p) / 100,
          items: [
            gaItem({ id: p.sku, name: p.name, category: p.category, pricePaise: sellingPrice(p) }),
          ],
        }}
      />
      <Breadcrumbs
        items={[
          { name: "Home", href: "/" },
          { name: "Shop", href: "/shop" },
          { name: cat.name, href: `/shop/${p.category}` },
          { name: p.name, href: `/product/${p.slug}` },
        ]}
      />

      <SelectionProvider
        initialSwatch={(firstInStock ?? swatches[0])?.slug}
        swatchSlugs={swatches.map((s) => s.slug)}
      >
        <div className="mt-6 grid gap-8 md:grid-cols-2 lg:gap-12">
          <Gallery images={p.images} productName={p.name} />
          <div>
            <p className="text-xs font-medium tracking-[0.2em] text-gold-text uppercase">
              {cat.name}
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-primary md:text-4xl">{p.name}</h1>
            <Price pricePaise={p.pricePaise} salePaise={p.salePaise} size="lg" className="mt-4" />
            <p className="mt-1 text-xs text-muted-foreground">Inclusive of all taxes</p>
            <p className="mt-4 leading-relaxed">{p.shortDescription}</p>
            {p.fabric && (
              <p className="mt-2 text-sm">
                <span className="font-medium">Fabric:</span> {p.fabricComposition ?? p.fabric}
              </p>
            )}
            <div className="mt-6">
              <PurchasePanel product={toPurchaseProduct(p)} />
            </div>
            <TrustBadges compact className="mt-8 border-t pt-6" />
          </div>
        </div>
      </SelectionProvider>

      <div className="mt-16 grid gap-12 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="description">
            <h2 id="description" className="text-2xl font-semibold">
              Product details
            </h2>
            <PlainText text={p.description} className="mt-2 max-w-prose text-muted-foreground" />
          </section>

          {isCosmetic && (
            <>
              {p.shades.length > 0 && (
                <section aria-labelledby="shades">
                  <h2 id="shades" className="text-2xl font-semibold">
                    Shades and who they suit
                  </h2>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {p.shades.map((s) => (
                      <li
                        key={s.slug}
                        className="flex items-center gap-3 rounded-xl border bg-card p-3"
                      >
                        <span
                          aria-hidden
                          className="size-10 shrink-0 rounded-full border"
                          style={{ backgroundColor: s.hex }}
                        />
                        <div className="text-sm">
                          <p className="font-medium">{s.name}</p>
                          <p className="text-muted-foreground">
                            {[
                              s.undertone && `${s.undertone} undertone`,
                              s.skinTones.length > 0 && `suits ${s.skinTones.join(", ")} skin`,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "Universal shade"}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {p.howToUse.length > 0 && (
                <section aria-labelledby="how-to-use">
                  <h2 id="how-to-use" className="text-2xl font-semibold">
                    How to use
                  </h2>
                  <ol className="mt-3 list-decimal space-y-2 pl-5">
                    {p.howToUse.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </section>
              )}
              {p.ingredients && (
                <section aria-labelledby="ingredients">
                  <h2 id="ingredients" className="text-2xl font-semibold">
                    Ingredients
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {p.ingredients}
                  </p>
                  {p.skinTypes.length > 0 && (
                    <p className="mt-3 text-sm">
                      <span className="font-medium">Suitable for:</span>{" "}
                      {p.skinTypes.includes("all")
                        ? "all skin types"
                        : `${p.skinTypes.join(", ")} skin`}
                    </p>
                  )}
                  <p className="mt-3 rounded-lg bg-accent p-3 text-sm">
                    <strong>Patch test first:</strong> apply a little behind your ear and wait 24
                    hours before regular use. Stop use if irritation occurs.
                  </p>
                </section>
              )}
            </>
          )}

          {!isCosmetic && p.sizes.length > 0 && (
            <section aria-labelledby="size-chart-title" id="size-chart" className="scroll-mt-24">
              <h2 id="size-chart-title" className="text-2xl font-semibold">
                Size chart
              </h2>
              <div className="mt-4">
                <SizeChartTable sizes={p.sizes} />
              </div>
            </section>
          )}

          {p.careInstructions.length > 0 && (
            <section aria-labelledby="care">
              <h2 id="care" className="text-2xl font-semibold">
                Fabric care
              </h2>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
                {p.careInstructions.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="reviews">
            <h2 id="reviews" className="mb-4 text-2xl font-semibold">
              Customer reviews
            </h2>
            <ReviewsList reviews={reviews} />
          </section>

          <section aria-labelledby="product-faq">
            <h2 id="product-faq" className="mb-4 text-2xl font-semibold">
              Questions about this product
            </h2>
            <FaqList faqs={faqs} />
          </section>
        </div>

        {p.specs.length > 0 && (
          <aside
            aria-labelledby="specs"
            className="h-fit rounded-xl border bg-card p-5 lg:sticky lg:top-24"
          >
            <h2 id="specs" className="text-lg font-semibold">
              Specifications
            </h2>
            <dl className="mt-3 divide-y text-sm">
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-muted-foreground">SKU</dt>
                <dd className="text-right font-medium">{p.sku}</dd>
              </div>
              {p.fabric && (
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-muted-foreground">Fabric</dt>
                  <dd className="text-right font-medium">{p.fabric}</dd>
                </div>
              )}
              {p.specs.map((s) => (
                <div key={s.label} className="flex justify-between gap-4 py-2">
                  <dt className="text-muted-foreground">{s.label}</dt>
                  <dd className="text-right font-medium">{s.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              Updated {formatDate(p.contentUpdatedAt)}
            </p>
          </aside>
        )}
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related" className="mt-16">
          <SectionHeading
            id="related"
            title="You may also like"
            action={{ href: `/shop/${p.category}`, label: `More ${cat.name.toLowerCase()}` }}
          />
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}
