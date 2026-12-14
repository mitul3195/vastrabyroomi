/**
 * Typed schema.org JSON-LD builders. Rules:
 *  - Only describe what is VISIBLE on the page (FAQ text, steps, prices must match).
 *  - Never emit aggregateRating/review from sample or unapproved reviews.
 *  - Never emit placeholder business data (LocalBusiness only when a real address exists).
 */
import {
  absoluteUrl,
  hasPhysicalAddress,
  isPlaceholder,
  siteConfig,
  socialProfiles,
} from "@/config/site";
import { paiseToRupeeString } from "../format";
import type { FaqItem } from "../schemas/common";
import type { Review } from "../schemas/misc";
import { mainImage, sellingPrice, totalStock, type Product } from "../schemas/product";

export type JsonLd = {
  "@context"?: "https://schema.org";
  "@type": string | string[];
  [key: string]: unknown;
};

const ctx = "https://schema.org" as const;
export const ORG_ID = `${siteConfig.url}/#organization`;
export const WEBSITE_ID = `${siteConfig.url}/#website`;
export const STORE_ID = `${siteConfig.url}/#store`;

const abs = (url: string) => (/^https?:\/\//.test(url) ? url : absoluteUrl(url));
export const LOGO_URL = absoluteUrl("/logo.png");

export function organizationJsonLd(): JsonLd {
  const c = siteConfig.contact;
  const hasWa = !isPlaceholder(c.whatsappNumber);
  const hasEmail = !isPlaceholder(c.email);
  return {
    "@context": ctx,
    "@type": "Organization",
    "@id": ORG_ID,
    name: siteConfig.name,
    alternateName: "RooMi",
    slogan: siteConfig.tagline,
    description: siteConfig.description,
    url: siteConfig.url,
    logo: { "@type": "ImageObject", url: LOGO_URL, width: 512, height: 512 },
    ...(hasPhysicalAddress()
      ? {
          address: {
            "@type": "PostalAddress",
            streetAddress: siteConfig.address.street,
            addressLocality: siteConfig.address.city,
            addressRegion: siteConfig.address.state,
            postalCode: siteConfig.address.postalCode,
            addressCountry: "IN",
          },
        }
      : {}),
    areaServed: { "@type": "Country", name: "India" },
    knowsAbout: ["Kurtis", "Kurta sets", "Short kurtas", "Indian ethnic wear", "Cosmetics"],
    ...(socialProfiles().length ? { sameAs: socialProfiles() } : {}),
    ...(isPlaceholder(siteConfig.foundingYear) ? {} : { foundingDate: siteConfig.foundingYear }),
    ...(isPlaceholder(siteConfig.founderName)
      ? {}
      : { founder: { "@type": "Person", name: siteConfig.founderName } }),
    ...(hasWa || hasEmail
      ? {
          contactPoint: [
            {
              "@type": "ContactPoint",
              contactType: "customer support",
              ...(hasWa
                ? { telephone: `+${c.whatsappNumber}`, url: `https://wa.me/${c.whatsappNumber}` }
                : {}),
              ...(hasEmail ? { email: c.email } : {}),
              availableLanguage: c.languages,
              areaServed: "IN",
            },
          ],
        }
      : {}),
  };
}

export function websiteJsonLd(): JsonLd {
  return {
    "@context": ctx,
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: siteConfig.name,
    url: siteConfig.url,
    inLanguage: "en-IN",
    publisher: { "@id": ORG_ID },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteConfig.url}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/** Physical store — returns null until a real address is configured. */
export function storeJsonLd(): JsonLd | null {
  if (!hasPhysicalAddress()) return null;
  const a = siteConfig.address;
  const c = siteConfig.contact;
  return {
    "@context": ctx,
    "@type": "ClothingStore",
    "@id": STORE_ID,
    name: siteConfig.name,
    url: siteConfig.url,
    image: LOGO_URL,
    parentOrganization: { "@id": ORG_ID },
    address: {
      "@type": "PostalAddress",
      streetAddress: a.street,
      addressLocality: a.city,
      addressRegion: a.state,
      postalCode: a.postalCode,
      addressCountry: "IN",
    },
    ...(a.latitude && a.longitude
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: Number(a.latitude),
            longitude: Number(a.longitude),
          },
        }
      : {}),
    // Google Maps listing — links this store to its map/Business Profile entity (local SEO / GEO).
    ...(a.mapUrl ? { hasMap: a.mapUrl } : {}),
    openingHours: c.openingHoursSpec,
    priceRange: siteConfig.policies.priceRange,
    currenciesAccepted: "INR",
    paymentAccepted: "UPI",
    areaServed: { "@type": "Country", name: "India" },
    ...(isPlaceholder(c.whatsappNumber) ? {} : { telephone: `+${c.whatsappNumber}` }),
  };
}

export function breadcrumbJsonLd(items: { name: string; href: string }[]): JsonLd {
  return {
    "@context": ctx,
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: abs(c.href),
    })),
  };
}

export function faqPageJsonLd(faqs: FaqItem[]): JsonLd | null {
  if (!faqs.length) return null;
  const unique = faqs.filter((f, i, all) => all.findIndex((x) => x.question === f.question) === i);
  return {
    "@context": ctx,
    "@type": "FAQPage",
    mainEntity: unique.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

export function itemListJsonLd(products: Pick<Product, "slug" | "name">[], name: string): JsonLd {
  return {
    "@context": ctx,
    "@type": "ItemList",
    name,
    numberOfItems: products.length,
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: absoluteUrl(`/product/${p.slug}`),
      name: p.name,
    })),
  };
}

/** Last day of next year — a stable, honest "price valid until" for list prices. */
export function priceValidUntil(now = new Date()): string {
  return `${now.getUTCFullYear() + 1}-12-31`;
}

export function productJsonLd(p: Product, reviews: Review[], now = new Date()): JsonLd {
  const pol = siteConfig.policies;
  const real = reviews.filter((r) => !r.isSample && r.isApproved && r.productId === p.id);
  const images = [mainImage(p), ...p.images.filter((i) => !i.isMain)]
    .filter(Boolean)
    .map((i) => abs(i!.src));
  const inStock = totalStock(p) > 0;
  const url = absoluteUrl(`/product/${p.slug}`);
  const isCosmetic = p.category === "cosmetics";

  return {
    "@context": ctx,
    "@type": "Product",
    "@id": `${url}#product`,
    name: p.name,
    description: p.shortDescription,
    sku: p.sku,
    url,
    image: images,
    brand: { "@type": "Brand", name: siteConfig.name },
    category: p.category,
    ...(p.fabric ? { material: p.fabricComposition ?? p.fabric } : {}),
    ...(p.colors.length ? { color: p.colors.map((c) => c.name).join(", ") } : {}),
    ...(p.sizes.length ? { size: p.sizes.join(", ") } : {}),
    ...(!isCosmetic ? { audience: { "@type": "PeopleAudience", suggestedGender: "female" } } : {}),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "INR",
      price: paiseToRupeeString(sellingPrice(p)),
      priceValidUntil: priceValidUntil(now),
      availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": ORG_ID },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: {
          "@type": "MonetaryAmount",
          value: paiseToRupeeString(
            sellingPrice(p) >= pol.freeShippingThresholdPaise ? 0 : pol.shippingFeePaise,
          ),
          currency: "INR",
        },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "IN" },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: {
            "@type": "QuantitativeValue",
            minValue: pol.dispatchDays.min,
            maxValue: pol.dispatchDays.max,
            unitCode: "DAY",
          },
          transitTime: {
            "@type": "QuantitativeValue",
            minValue: pol.deliveryDays.min,
            maxValue: pol.deliveryDays.max,
            unitCode: "DAY",
          },
        },
      },
      hasMerchantReturnPolicy: isCosmetic
        ? {
            "@type": "MerchantReturnPolicy",
            applicableCountry: "IN",
            returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
          }
        : {
            "@type": "MerchantReturnPolicy",
            applicableCountry: "IN",
            returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
            merchantReturnDays: pol.returnWindowDays,
            returnMethod: "https://schema.org/ReturnByMail",
            returnFees: "https://schema.org/FreeReturn",
            merchantReturnLink: absoluteUrl("/shipping-returns"),
          },
    },
    ...(real.length
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: (real.reduce((s, r) => s + r.rating, 0) / real.length).toFixed(1),
            reviewCount: real.length,
            bestRating: 5,
            worstRating: 1,
          },
          review: real.slice(0, 10).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.authorName },
            datePublished: r.reviewDate.slice(0, 10),
            reviewRating: {
              "@type": "Rating",
              ratingValue: r.rating,
              bestRating: 5,
              worstRating: 1,
            },
            ...(r.title ? { name: r.title } : {}),
            reviewBody: r.body,
          })),
        }
      : {}),
  };
}

export function blogPostingJsonLd(post: {
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  updatedAt: string;
  author: { name: string };
}): JsonLd {
  const url = absoluteUrl(`/blog/${post.slug}`);
  return {
    "@context": ctx,
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    headline: post.title,
    description: post.description,
    url,
    mainEntityOfPage: url,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    inLanguage: "en-IN",
    image: absoluteUrl(`/og/blog/${post.slug}`),
    author: { "@type": "Organization", name: post.author.name, url: absoluteUrl("/about") },
    publisher: { "@id": ORG_ID },
  };
}

export function howToJsonLd(opts: {
  name: string;
  description: string;
  path: string;
  steps: { title: string; text: string }[];
  totalTimeIso?: string;
}): JsonLd {
  const url = absoluteUrl(opts.path);
  return {
    "@context": ctx,
    "@type": "HowTo",
    name: opts.name,
    description: opts.description,
    url,
    ...(opts.totalTimeIso ? { totalTime: opts.totalTimeIso } : {}),
    step: opts.steps.map((s, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: s.title,
      text: s.text,
      url: `${url}#step-${i + 1}`,
    })),
  };
}

/** Serialise for a <script type="application/ld+json"> — escapes "<" so content can't close the tag. */
// Characters are built from code points so no tool or editor can silently unescape them.
const BS = String.fromCharCode(92); // backslash
const ESCAPES: [string, string][] = [
  [String.fromCharCode(60), BS + "u003c"], // <
  [String.fromCharCode(0x2028), BS + "u2028"], // line separator
  [String.fromCharCode(0x2029), BS + "u2029"], // paragraph separator
];

export function serializeJsonLd(data: JsonLd | JsonLd[]): string {
  return ESCAPES.reduce((out, [ch, esc]) => out.split(ch).join(esc), JSON.stringify(data));
}
