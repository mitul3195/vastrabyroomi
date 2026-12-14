import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { blogPosts } from "@/content/blog/posts";
import { brandDescriptions, brandFacts } from "@/content/brand";
import { faqGroups, moreFaqs } from "@/content/faqs";
import { howToOrderSteps, upiPaySteps } from "@/content/guides";
import { siteConfig } from "@/config/site";
import { buildInquiryMessage, buildOrderRequestMessage } from "@/lib/whatsapp-message";
import { pageTitle, renderedTitle, TITLE_MAX } from "@/lib/seo";

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const blogDir = path.join(process.cwd(), "src", "content", "blog");

describe("blog", () => {
  it("every post has an MDX body, unique slug, valid dates and SEO-length meta", () => {
    expect(blogPosts).toHaveLength(6);
    expect(new Set(blogPosts.map((p) => p.slug)).size).toBe(blogPosts.length);
    for (const p of blogPosts) {
      const file = path.join(blogDir, `${p.slug}.mdx`);
      expect(existsSync(file), p.slug).toBe(true);
      expect(p.description.length, p.slug).toBeLessThanOrEqual(155);
      expect(renderedTitle(pageTitle(p.title)).length, p.slug).toBeLessThanOrEqual(TITLE_MAX);
      expect(p.updatedAt >= p.publishedAt).toBe(true);
      expect(p.author.name).not.toMatch(/^\[/);
    }
  });
  it("article bodies start answer-first (no H1, opening paragraph before the first heading)", () => {
    for (const p of blogPosts) {
      const body = readFileSync(path.join(blogDir, `${p.slug}.mdx`), "utf8");
      expect(body, p.slug).not.toMatch(/^# /m); // the page renders the only <h1>
      const firstPara = body.split(/\n## /)[0]!.trim();
      expect(words(firstPara), p.slug).toBeGreaterThanOrEqual(30);
      expect(words(body), p.slug).toBeGreaterThanOrEqual(300);
    }
  });
  it("internal links in articles point at real routes", () => {
    const routes = new Set([
      "/shop/kurtis",
      "/shop/kurta-sets",
      "/shop/short-kurtas",
      "/shop/cosmetics",
      "/size-guide",
      "/fabric-guide",
      "/shade-guide",
      "/how-to-order",
      "/how-to-pay-with-upi",
      "/contact",
    ]);
    for (const p of blogPosts) {
      const body = readFileSync(path.join(blogDir, `${p.slug}.mdx`), "utf8");
      for (const [, href] of body.matchAll(/\]\((\/[^)]+)\)/g))
        expect(routes.has(href!), `${p.slug} → ${href}`).toBe(true);
      for (const r of p.related) expect(routes.has(r.href), r.href).toBe(true);
    }
  });
});

describe("brand & guides", () => {
  it("brand descriptions are roughly 50 / 100 / 250 words", () => {
    expect(words(brandDescriptions.short)).toBeGreaterThanOrEqual(40);
    expect(words(brandDescriptions.short)).toBeLessThanOrEqual(65);
    expect(words(brandDescriptions.medium)).toBeGreaterThanOrEqual(85);
    expect(words(brandDescriptions.medium)).toBeLessThanOrEqual(125);
    expect(words(brandDescriptions.long)).toBeGreaterThanOrEqual(220);
    expect(words(brandDescriptions.long)).toBeLessThanOrEqual(290);
  });
  it("never publishes placeholder values", () => {
    const all = [...Object.values(brandDescriptions), ...brandFacts.map((f) => f.value)].join(" ");
    expect(all).not.toMatch(/\[[a-z-]+\]/i);
  });
  it("brand name is spelled consistently", () => {
    expect(Object.values(brandDescriptions).join(" ")).not.toMatch(
      /Vastra by Roomi|VastraByRoomi|Vastra By Roomi\b/,
    );
  });
  it("guides have steps and FAQ groups are concise", () => {
    // Step lists follow the ordering mode (WhatsApp ordering is the default in tests).
    const wa = siteConfig.ordering.mode === "whatsapp";
    expect(howToOrderSteps.length).toBe(7);
    expect(upiPaySteps.length).toBe(wa ? 5 : 6);
    if (wa) {
      expect(howToOrderSteps.map((s) => s.title)).toContain("Send it on WhatsApp");
      expect(JSON.stringify(howToOrderSteps)).not.toMatch(/Enter your UTR/);
    }
    for (const f of [...faqGroups.flatMap((g) => g.faqs), ...Object.values(moreFaqs)]) {
      expect(words(f.answer), f.question).toBeLessThanOrEqual(70);
    }
  });
  it("inquiry WhatsApp message includes the details", () => {
    const m = buildInquiryMessage(
      {
        name: "Asha",
        phone: "9876543210",
        typeLabel: "Size help",
        message: "Bust 36, which size?",
      },
      "Vastra By RooMi",
    );
    expect(m).toContain("(Size help)");
    expect(m).toContain("+91 9876543210");
    expect(m).toContain("Bust 36, which size?");
  });
});

describe("WhatsApp ordering message", () => {
  it("lists the order, sizes, total and address and asks for payment details", () => {
    const m = buildOrderRequestMessage(
      {
        orderId: "VBR-20261202-001",
        customer: {
          name: "Asha Patel",
          phone: "9876543210",
          address: "12 MG Road, Manjalpur",
          city: "Vadodara",
          state: "Gujarat",
          pincode: "390011",
          notes: "Please call before delivery",
        },
        items: [
          {
            name: "Cotton Printed Straight Kurti",
            size: "6XL",
            color: "Indigo Blue",
            qty: 2,
            lineTotalPaise: 179800,
          },
        ],
        subtotalPaise: 179800,
        discountPaise: 0,
        shippingPaise: 0,
        totalPaise: 179800,
      },
      "Vastra By RooMi",
    );
    expect(m).toContain("VBR-20261202-001");
    expect(m).toContain("Size 6XL");
    expect(m).toContain("× 2");
    expect(m).toContain("Total: ₹1,798");
    expect(m).toContain("Vadodara, Gujarat - 390011");
    expect(m).toContain("Please call before delivery");
    expect(m).toMatch(/payment details/);
    expect(m).not.toMatch(/UTR/);
  });
});
