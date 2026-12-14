import { renderOgCard } from "@/server/og";

export const revalidate = 86400;

/**
 * Default share card (home, guides, policies…). OG images live under /og/* (outside the [locale]
 * segment) so their public URLs are clean and never redirect.
 */
export async function GET() {
  return renderOgCard({
    eyebrow: "Indian ethnic wear & beauty",
    title: "Kurtis, kurta sets & cosmetics",
    subtitle:
      "Comfortable everyday and festive styles in S–6XL, and makeup shades for Indian skin.",
  });
}
