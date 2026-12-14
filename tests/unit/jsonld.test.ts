import { describe, expect, it } from "vitest";
import { blogPosts } from "@/content/blog/posts";
import { categoryContent } from "@/content/categories";
import { homeFaqs } from "@/content/faqs";
import { howToOrderSteps } from "@/content/guides";
import {
  blogPostingJsonLd,
  breadcrumbJsonLd,
  faqPageJsonLd,
  howToJsonLd,
  itemListJsonLd,
  organizationJsonLd,
  productJsonLd,
  serializeJsonLd,
  storeJsonLd,
  websiteJsonLd,
  type JsonLd,
} from "@/lib/jsonld";
import type { Review } from "@/lib/schemas/misc";
import { seedReviews } from "@/seed/misc";
import { seedProducts } from "@/seed/products";

/** Round-trip through the exact serialisation the page uses. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests poke into arbitrary JSON-LD
const roundTrip = (d: JsonLd) => JSON.parse(serializeJsonLd(d)) as Record<string, any>;
const now = new Date("2026-11-29T00:00:00Z");

describe("JSON-LD builders", () => {
  it("Organization + WebSite have required fields and a SearchAction", () => {
    const org = roundTrip(organizationJsonLd());
    expect(org).toMatchObject({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Vastra By RooMi",
    });
    expect(org.url).toMatch(/^https?:\/\//);
    expect(org.logo.url).toMatch(/\/logo\.png$/);
    const site = roundTrip(websiteJsonLd());
    expect(site.potentialAction.target.urlTemplate).toContain("/search?q={search_term_string}");
    expect(site.potentialAction["query-input"]).toBe("required name=search_term_string");
  });

  it("does not publish placeholder business data", () => {
    const org = serializeJsonLd(organizationJsonLd());
    expect(org).not.toMatch(/\[(founder|founding|email|91X|instagram|facebook)/i);
    expect(storeJsonLd()).toBeNull(); // no real address configured in tests
  });

  it("Product: offers, shipping, return policy for every seed product", () => {
    for (const p of seedProducts) {
      const d = roundTrip(productJsonLd(p, [], now));
      expect(d["@type"]).toBe("Product");
      expect(d.name).toBe(p.name);
      expect(d.image.length).toBeGreaterThan(0);
      expect(d.image.every((u: string) => /^https?:\/\//.test(u))).toBe(true);
      expect(d.offers).toMatchObject({
        "@type": "Offer",
        priceCurrency: "INR",
        priceValidUntil: "2027-12-31",
      });
      expect(d.offers.price).toMatch(/^\d+\.\d{2}$/);
      expect(d.offers.availability).toMatch(/schema\.org\/(InStock|OutOfStock)$/);
      expect(d.offers.shippingDetails.shippingDestination.addressCountry).toBe("IN");
      expect(d.offers.hasMerchantReturnPolicy.applicableCountry).toBe("IN");
      if (p.category === "cosmetics") {
        expect(d.offers.hasMerchantReturnPolicy.returnPolicyCategory).toMatch(/NotPermitted$/);
      } else {
        expect(d.offers.hasMerchantReturnPolicy.merchantReturnDays).toBe(7);
      }
    }
  });

  it("never builds ratings from sample reviews", () => {
    const p = seedProducts[0]!;
    const sampleOnly = seedReviews.filter((r) => r.productId === p.id);
    expect(sampleOnly.length).toBeGreaterThan(0);
    const d = roundTrip(productJsonLd(p, sampleOnly, now));
    expect(d.aggregateRating).toBeUndefined();
    expect(d.review).toBeUndefined();
  });

  it("builds aggregateRating from real approved reviews only", () => {
    const p = seedProducts[0]!;
    const real: Review[] = [
      { ...seedReviews[0]!, id: "r1", isSample: false, isApproved: true, rating: 5 },
      { ...seedReviews[0]!, id: "r2", isSample: false, isApproved: true, rating: 4 },
      { ...seedReviews[0]!, id: "r3", isSample: false, isApproved: false, rating: 1 },
    ];
    const d = roundTrip(productJsonLd(p, real, now));
    expect(d.aggregateRating).toMatchObject({ ratingValue: "4.5", reviewCount: 2 });
    expect(d.review).toHaveLength(2);
  });

  it("BreadcrumbList, ItemList, FAQPage, HowTo, BlogPosting", () => {
    const bc = roundTrip(
      breadcrumbJsonLd([
        { name: "Home", href: "/" },
        { name: "Kurtis", href: "/shop/kurtis" },
      ]),
    );
    expect(bc.itemListElement[1]).toMatchObject({ position: 2, name: "Kurtis" });
    expect(bc.itemListElement[1].item).toMatch(/^https?:\/\/.+\/shop\/kurtis$/);

    const list = roundTrip(itemListJsonLd(seedProducts.slice(0, 3), "Kurtis"));
    expect(list.numberOfItems).toBe(3);

    const faq = roundTrip(faqPageJsonLd([...homeFaqs, homeFaqs[0]!])!);
    expect(faq.mainEntity).toHaveLength(homeFaqs.length); // de-duplicated
    expect(faq.mainEntity[0].acceptedAnswer.text).toBe(homeFaqs[0]!.answer);
    expect(faqPageJsonLd([])).toBeNull();
    for (const c of Object.values(categoryContent)) expect(faqPageJsonLd(c.faqs)).not.toBeNull();

    const how = roundTrip(
      howToJsonLd({
        name: "How to order",
        description: "x",
        path: "/how-to-order",
        steps: howToOrderSteps,
        totalTimeIso: "PT3M",
      }),
    );
    expect(how.step).toHaveLength(7);
    expect(how.step[0]).toMatchObject({
      "@type": "HowToStep",
      position: 1,
      name: howToOrderSteps[0]!.title,
    });

    for (const post of blogPosts) {
      const b = roundTrip(blogPostingJsonLd(post));
      expect(b).toMatchObject({
        "@type": "BlogPosting",
        headline: post.title,
        datePublished: post.publishedAt,
        dateModified: post.updatedAt,
      });
      expect(b.headline.length).toBeLessThanOrEqual(110);
    }
  });

  it("escapes </script> so user content cannot break out of the tag", () => {
    const s = serializeJsonLd(
      faqPageJsonLd([{ question: "x</script><script>alert(1)</script>", answer: "y" }])!,
    );
    expect(s).not.toContain("</script>");
    expect(JSON.parse(s).mainEntity[0].name).toBe("x</script><script>alert(1)</script>");
  });
});
