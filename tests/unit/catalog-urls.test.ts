import { describe, expect, it } from "vitest";
import {
  parseProductSearchParams,
  rawQueryString,
  serializeProductQuery,
} from "@/lib/catalog/query";
import { categoryContent } from "@/content/categories";
import { homeFaqs } from "@/content/faqs";
import { metaDescription, pageTitle, renderedTitle, TITLE_MAX } from "@/lib/seo";

describe("canonical catalog URLs", () => {
  it("normalises a no-JS form submission to one clean URL", () => {
    const raw = { size: ["M", "L"], color: "maroon", min: "", max: "1500", sort: "featured" };
    const q = parseProductSearchParams(raw);
    expect(serializeProductQuery(q)).toBe("?size=M,L&color=maroon&max=1500");
    expect(rawQueryString(raw)).not.toBe(serializeProductQuery(q)); // → page redirects
  });
  it("is a fixed point: parsing a canonical URL re-serialises identically", () => {
    const canonical = "?q=cotton&size=S,XL&fabric=cotton&min=500&sort=price-asc&page=2";
    const params = Object.fromEntries(new URLSearchParams(canonical.slice(1)));
    expect(serializeProductQuery(parseProductSearchParams(params))).toBe(canonical);
    expect(rawQueryString(params)).toBe(canonical);
  });
  it("omits defaults (page 1, featured)", () => {
    expect(serializeProductQuery({ page: 1, sort: "featured" })).toBe("");
  });
  it("empty price fields do not count as filters", () => {
    expect(parseProductSearchParams({ min: "", max: "" })).toMatchObject({
      minPricePaise: undefined,
      maxPricePaise: undefined,
    });
  });
});

describe("SEO helpers and content", () => {
  it("keeps rendered titles within 60 characters", () => {
    for (const c of Object.values(categoryContent)) {
      expect(renderedTitle(pageTitle(c.metaTitle)).length).toBeLessThanOrEqual(TITLE_MAX);
    }
    expect(renderedTitle(pageTitle("Short title"))).toBe("Short title | Vastra By RooMi");
  });
  it("trims meta descriptions to 155 characters", () => {
    expect(metaDescription("word ".repeat(80)).length).toBeLessThanOrEqual(155);
    for (const c of Object.values(categoryContent)) {
      expect(c.metaDescription.length).toBeLessThanOrEqual(155);
    }
  });
  it("category intros are 200–400 words (not thin pages)", () => {
    for (const c of Object.values(categoryContent)) {
      const words = [c.definition.answer, ...c.intro, ...c.buyingGuide.points.map((p) => p.text)]
        .join(" ")
        .split(/\s+/).length;
      expect(words, c.slug).toBeGreaterThanOrEqual(200);
      expect(words, c.slug).toBeLessThanOrEqual(400);
    }
  });
  it("FAQ answers are concise (answer-first, ≤ 70 words)", () => {
    for (const f of [...homeFaqs, ...Object.values(categoryContent).flatMap((c) => c.faqs)]) {
      expect(f.answer.split(/\s+/).length, f.question).toBeLessThanOrEqual(70);
    }
  });
});
