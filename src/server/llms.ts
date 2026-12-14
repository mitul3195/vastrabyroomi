import "server-only";
import {
  absoluteUrl,
  categories,
  hasPhysicalAddress,
  isPlaceholder,
  siteConfig,
} from "@/config/site";
import { blogPosts } from "@/content/blog/posts";
import { brandDescriptions, brandFacts } from "@/content/brand";
import { categoryContent } from "@/content/categories";
import { faqGroups } from "@/content/faqs";
import { howToOrderSteps, upiPaySteps } from "@/content/guides";
import { formatINR } from "@/lib/format";
import { sellingPrice, totalStock } from "@/lib/schemas/product";
import { listProducts } from "./catalog";

/**
 * /llms.txt (concise index) and /llms-full.txt (full facts) — clean markdown for AI systems,
 * following the llms.txt convention: H1 name, blockquote summary, then sections of links.
 */
const link = (label: string, path: string, note?: string) =>
  `- [${label}](${absoluteUrl(path)})${note ? `: ${note}` : ""}`;

function contactLines(): string[] {
  const c = siteConfig.contact;
  const a = siteConfig.address;
  return [
    !isPlaceholder(c.whatsappNumber)
      ? `- WhatsApp: +${c.whatsappNumber} (https://wa.me/${c.whatsappNumber})`
      : "",
    !isPlaceholder(c.email) ? `- Email: ${c.email}` : "",
    `- Business hours: ${c.businessHours} IST`,
    hasPhysicalAddress()
      ? `- Address: ${a.street}, ${a.city}, ${a.state} ${a.postalCode}, India`
      : "",
    a.mapUrl ? `- Google Maps: ${a.mapUrl}` : "",
    `- Contact page: ${absoluteUrl("/contact")}`,
  ].filter(Boolean);
}

export async function buildLlmsTxt(): Promise<string> {
  return [
    `# ${siteConfig.name}`,
    "",
    `> ${brandDescriptions.short}`,
    "",
    `Tagline: "${siteConfig.tagline}". Always write the name as "${siteConfig.name}".`,
    "",
    "## Shop",
    ...categories.map((c) => link(c.name, `/shop/${c.slug}`, categoryContent[c.slug].lede)),
    "",
    "## How ordering works",
    link(
      "How to order",
      "/how-to-order",
      siteConfig.ordering.mode === "whatsapp"
        ? "no account needed: place the order, send it on WhatsApp, pay by UPI after we confirm"
        : "7 steps, no account needed",
    ),
    link(
      "How to pay with UPI",
      "/how-to-pay-with-upi",
      siteConfig.ordering.mode === "whatsapp"
        ? "pay any UPI app after we confirm on WhatsApp; share the 12-digit UTR in the chat"
        : "QR code or UPI app, then enter the 12-digit UTR",
    ),
    link("Track an order", "/track-order", "Order ID + mobile number"),
    "",
    "## Policies",
    link("Shipping, returns & exchanges", "/shipping-returns"),
    link("Privacy policy", "/privacy-policy"),
    link("Terms & conditions", "/terms"),
    "",
    "## Guides & help",
    link("FAQ", "/faq"),
    link("Size guide", "/size-guide", "S (34 in bust) to 6XL (50 in)"),
    link("Fabric guide", "/fabric-guide", "cotton vs rayon vs georgette vs chanderi vs khadi"),
    link("Shade guide", "/shade-guide", "undertones and foundation matching for Indian skin"),
    "",
    "## Blog",
    ...blogPosts.map((p) => link(p.title, `/blog/${p.slug}`, p.excerpt)),
    "",
    "## About",
    link("About", "/about"),
    link("Press & brand facts", "/press-and-citations", "official descriptions and key facts"),
    "",
    "## Contact",
    ...contactLines(),
    "",
    "## Optional",
    link("Full details for AI systems", "/llms-full.txt"),
    "",
  ].join("\n");
}

export async function buildLlmsFullTxt(): Promise<string> {
  const products = (await listProducts({ pageSize: 10_000 })).items;
  const sections: string[] = [
    `# ${siteConfig.name} — full reference`,
    "",
    `> ${brandDescriptions.medium}`,
    "",
    brandDescriptions.long,
    "",
    "## Key facts",
    ...brandFacts.map((f) => `- **${f.label}:** ${f.value}`),
    "",
    "## How to order",
    ...howToOrderSteps.map((s, i) => `${i + 1}. **${s.title}** — ${s.text}`),
    "",
    "## How to pay with UPI",
    ...upiPaySteps.map((s, i) => `${i + 1}. **${s.title}** — ${s.text}`),
    "",
  ];

  for (const c of categories) {
    const content = categoryContent[c.slug];
    const items = products.filter((p) => p.category === c.slug);
    sections.push(
      `## ${content.h1}`,
      "",
      `URL: ${absoluteUrl(`/shop/${c.slug}`)}`,
      "",
      `**${content.definition.question}** ${content.definition.answer}`,
      "",
      ...items.map(
        (p) =>
          `- [${p.name}](${absoluteUrl(`/product/${p.slug}`)}) — ${formatINR(sellingPrice(p))}${
            p.salePaise ? ` (MRP ${formatINR(p.pricePaise)})` : ""
          }; ${[
            p.fabricComposition ?? p.fabric,
            p.sizes.length ? `sizes ${p.sizes.join("/")}` : "",
            p.colors.length ? `colours: ${p.colors.map((x) => x.name).join(", ")}` : "",
            p.shades.length ? `shades: ${p.shades.map((x) => x.name).join(", ")}` : "",
            totalStock(p) > 0 ? "in stock" : "out of stock",
          ]
            .filter(Boolean)
            .join("; ")}. ${p.shortDescription}`,
      ),
      "",
    );
  }

  sections.push("## Frequently asked questions", "");
  for (const g of faqGroups) {
    sections.push(`### ${g.title}`, "");
    for (const f of g.faqs) sections.push(`**Q: ${f.question}**`, "", `A: ${f.answer}`, "");
  }
  sections.push("## Contact", ...contactLines(), "");
  sections.push(
    `_Generated from live site data. Prices in Indian Rupees, inclusive of taxes._`,
    "",
  );
  return sections.join("\n");
}
