import type { Metadata } from "next";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  MapPin,
  MessageCircle,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import Image from "next/image";
import { setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { FaqList } from "@/components/common/faq-list";
import { SectionHeading } from "@/components/common/section-heading";
import { ProductGrid } from "@/components/product/product-card";
import { ReviewsList } from "@/components/product/reviews-list";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { JsonLd } from "@/components/seo/json-ld";
import { brandDescriptions } from "@/content/brand";
import { homeFaqs } from "@/content/faqs";
import { homeContent } from "@/content/home";
import {
  categories,
  hasPhysicalAddress,
  isPlaceholder,
  isWhatsAppOrdering,
  siteConfig,
} from "@/config/site";
import { formatINR } from "@/lib/format";
import { faqPageJsonLd } from "@/lib/jsonld";
import { mainImage, sellingPrice, type Product } from "@/lib/schemas/product";
import { cn } from "@/lib/utils";
import { brandWhatsAppUrl } from "@/lib/whatsapp";
import { getDisplayReviews, getHomeCollections, isSampleProduct } from "@/server/catalog";

export const revalidate = 3600;

const fromCity = hasPhysicalAddress() ? ` from ${siteConfig.address.city}` : "";

export const metadata: Metadata = {
  title: { absolute: `${siteConfig.name} | Buy Kurtis & Kurta Sets Online India` },
  description: `Shop kurtis, 3-piece kurta sets, short kurtas and cosmetics for Indian skin tones${fromCity}, delivered across India. Pay securely by UPI.`,
  alternates: alternatesFor("/"),
};

const eyebrowClass = "text-xs font-medium tracking-[0.2em] text-gold-text uppercase";

/** Arch ("jharokha") framed product image for the hero collage. */
function ArchImage({
  product,
  className,
  priority = false,
  sizes,
}: {
  product: Product;
  className?: string;
  priority?: boolean;
  sizes: string;
}) {
  const img = mainImage(product);
  if (!img) return null;
  return (
    <Link
      href={`/product/${product.slug}`}
      className={cn(
        "group relative block overflow-hidden rounded-t-[999px] rounded-b-2xl border-4 border-background bg-muted shadow-xl ring-1 ring-gold/40",
        className,
      )}
    >
      <Image
        src={img.src}
        alt={img.alt}
        fill
        priority={priority}
        fetchPriority={priority ? "high" : undefined}
        sizes={sizes}
        className="object-cover transition duration-500 group-hover:scale-[1.03]"
      />
      <span className="sr-only">{product.name}</span>
    </Link>
  );
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [{ newArrivals, bestSellers, featured, showcase, categoryCovers, gallery }, reviews] =
    await Promise.all([getHomeCollections(), getDisplayReviews(undefined, 4)]);
  const { hero, promo, banners, howItWorks } = homeContent;
  const p = siteConfig.policies;
  const instagram = isPlaceholder(siteConfig.social.instagram) ? null : siteConfig.social.instagram;
  const located = hasPhysicalAddress()
    ? `${siteConfig.address.city}, ${siteConfig.address.state}`
    : null;

  // Hero image: one product.
  // Your own products (real photos) always come before sample products.
  const heroProduct = [
    ...showcase.filter((x) => !isSampleProduct(x)),
    ...featured,
    ...newArrivals,
    ...bestSellers,
  ].find((x) => mainImage(x));

  const usps: { icon: LucideIcon; title: string; text: string }[] = [
    { icon: ShieldCheck, title: "Secure UPI payment", text: "Google Pay, PhonePe, Paytm & more" },
    {
      icon: Truck,
      title: "Delivery across India",
      text: `Free shipping above ${formatINR(p.freeShippingThresholdPaise)}`,
    },
    {
      icon: RefreshCcw,
      title: "Easy size exchange",
      text: `Within ${p.returnWindowDays} days of delivery`,
    },
    { icon: MessageCircle, title: "Help on WhatsApp", text: siteConfig.contact.businessHours },
  ];

  const facts = [
    ...(located ? [{ label: "Based in", value: `${located}, India` }] : []),
    { label: "Ships to", value: "All of India" },
    { label: "Sizes", value: "S to 6XL (34–50″ bust)" },
    { label: "Payment", value: "UPI (no cash on delivery)" },
    {
      label: "Dispatch",
      value: `${p.dispatchDays.min}–${p.dispatchDays.max} business days`,
    },
  ];

  return (
    <>
      <JsonLd data={faqPageJsonLd(homeFaqs)} />

      {/* ───────── Hero ───────── */}
      <section
        aria-labelledby="hero-title"
        className="relative overflow-hidden bg-gradient-to-br from-accent via-background to-secondary/60"
      >
        {/* Decorative soft motifs */}
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-gold/10 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-32 -left-24 size-96 rounded-full bg-primary/5 blur-3xl"
        />

        <div className="relative container-page grid items-center gap-10 py-12 md:py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            <p className={eyebrowClass}>{hero.eyebrow}</p>
            <h1
              id="hero-title"
              className="mt-4 text-4xl leading-[1.12] font-semibold text-primary md:text-5xl lg:text-[2.75rem] xl:text-[3.375rem]"
            >
              {/* Two-part line: "Grace in Every Thread," / "Glow in Every Shade" (2nd in gold italic). */}
              {(() => {
                const cut = hero.headline.indexOf(", ");
                if (cut < 0) return hero.headline;
                return (
                  <>
                    <span className="block">{hero.headline.slice(0, cut + 1)}</span>
                    <span className="block text-gold-text italic">
                      {hero.headline.slice(cut + 2)}
                    </span>
                  </>
                );
              })()}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
              {hero.text}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href={hero.primaryCta.href}>
                  {hero.primaryCta.label} <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href={hero.secondaryCta.href}>{hero.secondaryCta.label}</Link>
              </Button>
            </div>
            {promo && (
              <p className="mt-6 inline-flex flex-wrap items-center gap-2 rounded-full border border-gold/50 bg-background/80 px-4 py-2 text-sm">
                <Sparkles className="size-4 text-gold-text" aria-hidden />
                <strong className="font-semibold">{promo.label}</strong>
                <span className="text-muted-foreground">{promo.text}</span>
              </p>
            )}
            {located && (
              <p className="mt-4 flex items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="size-4 text-primary" aria-hidden />
                From {located} · Delivering across India
              </p>
            )}
          </div>

          {heroProduct && (
            <div className="relative mx-auto w-full max-w-[22rem] pt-4 pr-6 pb-10 pl-2 sm:max-w-sm lg:max-w-[25rem]">
              {/* Backdrop: soft glow + offset gold arch outline */}
              <div
                aria-hidden
                className="absolute inset-x-6 top-10 bottom-4 rounded-t-[999px] rounded-b-3xl bg-gradient-to-b from-gold/25 to-primary/10 blur-2xl"
              />
              <div
                aria-hidden
                className="absolute top-0 right-0 bottom-6 left-8 rounded-t-[999px] rounded-b-3xl border-2 border-gold/60"
              />

              <ArchImage
                product={heroProduct}
                priority
                sizes="(min-width: 1024px) 25rem, (min-width: 640px) 24rem, 85vw"
                className="aspect-[4/5.2] border-[6px]"
              />

              {/* Floating product card */}
              <Link
                href={`/product/${heroProduct.slug}`}
                className="absolute bottom-0 -left-2 flex max-w-[15rem] items-center gap-3 rounded-2xl border bg-background/95 py-3 pr-4 pl-3 shadow-lg backdrop-blur transition hover:border-primary sm:-left-8"
              >
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                  <Sparkles className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.7rem] font-medium tracking-wider text-gold-text uppercase">
                    {heroProduct.isNew ? "New arrival" : "Featured"}
                  </span>
                  <span className="block truncate text-sm font-semibold">{heroProduct.name}</span>
                  <span className="block text-sm text-primary">
                    {formatINR(sellingPrice(heroProduct))}
                  </span>
                </span>
              </Link>

              {/* Floating sizes chip */}
              <span className="absolute top-14 -right-1 rounded-full border bg-background/95 px-4 py-2 text-xs font-medium shadow-md backdrop-blur sm:-right-6">
                Sizes S – 6XL
              </span>
            </div>
          )}
        </div>
      </section>

      {/* ───────── USP strip ───────── */}
      <section aria-label="Why shop with us" className="border-y bg-background">
        <ul className="container-page grid grid-cols-2 gap-x-4 gap-y-5 py-6 lg:grid-cols-4">
          {usps.map((u) => (
            <li key={u.title} className="flex items-center gap-3">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                <u.icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block text-sm font-semibold">{u.title}</span>
                <span className="block text-xs text-muted-foreground">{u.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="container-page space-y-16 py-12 md:space-y-24 md:py-20">
        {/* ───────── Categories ───────── */}
        <section aria-labelledby="categories-title">
          <SectionHeading
            id="categories-title"
            eyebrow="Collections"
            title="Shop by category"
            action={{ href: "/shop", label: "Shop all" }}
          />
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {categories.map((c) => {
              const img = categoryCovers[c.slug];
              return (
                <li key={c.slug}>
                  <Link
                    href={`/shop/${c.slug}`}
                    className="group relative block aspect-[3/4] overflow-hidden rounded-2xl bg-gradient-to-br from-secondary to-accent"
                  >
                    {img && (
                      <Image
                        src={img.src}
                        alt=""
                        fill
                        sizes="(min-width: 768px) 25vw, 50vw"
                        className="object-cover transition duration-500 group-hover:scale-105"
                      />
                    )}
                    <span
                      aria-hidden
                      className="absolute inset-0 bg-gradient-to-t from-foreground/80 via-foreground/15 to-transparent"
                    />
                    <span className="absolute inset-x-0 bottom-0 p-4 text-background md:p-5">
                      <span className="block text-[0.7rem] tracking-[0.15em] uppercase opacity-90">
                        {c.slug === "cosmetics" ? "Beauty" : "Ethnic wear"}
                      </span>
                      <h3 className="mt-0.5 font-heading text-lg leading-tight font-semibold md:text-2xl">
                        {c.name}
                      </h3>
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium md:text-sm">
                        Shop now
                        <ArrowRight
                          className="size-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden
                        />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        {newArrivals.length > 0 && (
          <section aria-labelledby="new-title">
            <SectionHeading
              id="new-title"
              eyebrow="Just in"
              title="New arrivals"
              action={{ href: "/shop?sort=newest", label: "View all" }}
            />
            <ProductGrid products={newArrivals.slice(0, 4)} />
          </section>
        )}

        {/* ───────── Promo banners ───────── */}
        <section aria-label="Featured collections" className="grid gap-4 md:grid-cols-2 md:gap-6">
          {banners.map((b) => (
            <Link
              key={b.title}
              href={b.cta.href}
              className={cn(
                "group relative flex min-h-56 flex-col justify-end overflow-hidden rounded-2xl p-6 md:min-h-64 md:p-8",
                b.tone === "primary"
                  ? "bg-primary text-primary-foreground"
                  : "border border-gold/50 bg-accent text-foreground",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "absolute -top-16 -right-16 size-56 rounded-full transition-transform duration-500 group-hover:scale-110",
                  b.tone === "primary" ? "bg-primary-foreground/10" : "bg-gold/20",
                )}
              />
              <span
                aria-hidden
                className={cn(
                  "absolute top-10 right-10 size-24 rounded-t-full rounded-b-lg border-2",
                  b.tone === "primary" ? "border-primary-foreground/30" : "border-gold/60",
                )}
              />
              <span
                className={cn(
                  "relative text-xs tracking-[0.2em] uppercase",
                  b.tone === "primary" ? "opacity-85" : "text-gold-text",
                )}
              >
                {b.eyebrow}
              </span>
              <h2 className="relative mt-1 text-2xl font-semibold md:text-3xl">{b.title}</h2>
              <p
                className={cn(
                  "relative mt-2 max-w-md text-sm leading-relaxed",
                  b.tone === "primary" ? "opacity-90" : "text-muted-foreground",
                )}
              >
                {b.text}
              </p>
              <span
                className={cn(
                  "relative mt-5 inline-flex min-h-11 w-fit items-center gap-2 rounded-full px-5 text-sm font-medium",
                  b.tone === "primary"
                    ? "bg-primary-foreground text-primary"
                    : "bg-primary text-primary-foreground",
                )}
              >
                {b.cta.label}
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </span>
            </Link>
          ))}
        </section>

        {bestSellers.length > 0 && (
          <section aria-labelledby="best-title">
            <SectionHeading
              id="best-title"
              eyebrow="Customer favourites"
              title="Best sellers"
              action={{ href: "/shop", label: "Shop all" }}
            />
            <ProductGrid products={bestSellers.slice(0, 4)} />
          </section>
        )}

        {/* ───────── How it works ───────── */}
        <section
          aria-labelledby="how-title"
          className="rounded-3xl bg-primary px-6 py-10 text-primary-foreground md:px-12 md:py-14"
        >
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs tracking-[0.2em] uppercase opacity-80">Simple & secure</p>
              <h2 id="how-title" className="mt-1 text-2xl font-semibold md:text-3xl">
                How ordering works
              </h2>
              <p className="mt-2 max-w-2xl opacity-90">
                {isWhatsAppOrdering()
                  ? "No account and nothing to pay online — place your order, then confirm it with us on WhatsApp."
                  : "No account and no card details needed — just UPI, with order updates on WhatsApp."}
              </p>
            </div>
            <Link
              href="/how-to-order"
              className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
            >
              Full ordering guide <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {howItWorks.map((s, i) => (
              <li key={s.title} className="rounded-2xl bg-primary-foreground/10 p-5">
                <span className="flex size-10 items-center justify-center rounded-full bg-gold font-heading text-lg font-semibold text-foreground">
                  {i + 1}
                </span>
                <h3 className="mt-4 font-sans font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm leading-relaxed opacity-90">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ───────── About (answer-first: AEO/GEO) ───────── */}
        <section
          aria-labelledby="about-title"
          className="grid gap-8 rounded-3xl border bg-card p-6 md:p-10 lg:grid-cols-[1.4fr_1fr] lg:gap-12"
        >
          <div>
            <p className={eyebrowClass}>About the brand</p>
            <h2 id="about-title" className="mt-1 text-2xl font-semibold md:text-3xl">
              What is {siteConfig.name}?
            </h2>
            <p className="mt-4 text-lg leading-relaxed">{brandDescriptions.short}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <Link href="/about">
                  Our story <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/contact">Contact us</Link>
              </Button>
            </div>
          </div>
          <dl className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {facts.map((f) => (
              <div key={f.label} className="rounded-xl bg-accent/60 px-4 py-3">
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {f.label}
                </dt>
                <dd className="mt-0.5 font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {reviews.length > 0 && (
          <section aria-labelledby="reviews-title">
            <SectionHeading id="reviews-title" eyebrow="Reviews" title="What our customers say" />
            <ReviewsList reviews={reviews} />
          </section>
        )}

        {gallery.length > 0 && (
          <section aria-labelledby="gallery-title">
            <SectionHeading
              id="gallery-title"
              eyebrow={instagram ? "@ Instagram" : "Lookbook"}
              title="Styled by RooMi"
              action={instagram ? { href: instagram, label: "Follow us on Instagram" } : undefined}
            />
            <ul className="grid grid-cols-3 gap-2 md:grid-cols-6 md:gap-3">
              {gallery.map((g) => (
                <li key={g.img.id}>
                  <Link
                    href={`/product/${g.slug}`}
                    className="relative block aspect-square overflow-hidden rounded-xl bg-muted"
                  >
                    <Image
                      src={g.img.thumbSrc}
                      alt={g.img.alt}
                      fill
                      sizes="(min-width: 768px) 16vw, 33vw"
                      className="object-cover transition duration-500 hover:scale-105"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ───────── FAQ ───────── */}
        <section aria-labelledby="faq-title" className="grid gap-8 lg:grid-cols-[1fr_2fr]">
          <div>
            <p className={eyebrowClass}>Help</p>
            <h2 id="faq-title" className="mt-1 text-2xl font-semibold md:text-3xl">
              Frequently asked questions
            </h2>
            <p className="mt-3 text-muted-foreground">
              Can&apos;t find your answer? Message us on WhatsApp during{" "}
              {siteConfig.contact.businessHours}.
            </p>
            <Button asChild variant="whatsapp" className="mt-5">
              <a href={brandWhatsAppUrl()} rel="noopener">
                <WhatsAppIcon className="size-5" />
                Chat on WhatsApp
              </a>
            </Button>
            <p className="mt-4">
              <Link href="/faq" className="text-primary underline underline-offset-4">
                See all FAQs
              </Link>
            </p>
          </div>
          <FaqList faqs={homeFaqs} />
        </section>
      </div>
    </>
  );
}
