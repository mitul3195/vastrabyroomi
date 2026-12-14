import type { Metadata } from "next";
import { siteConfig } from "@/config/site";
import { routing } from "@/i18n/routing";

export const TITLE_MAX = 60;
export const DESCRIPTION_MAX = 155;
const SUFFIX = ` | ${siteConfig.name}`;

/**
 * Use the layout's "%s | Vastra By RooMi" template when it fits in 60 characters,
 * otherwise emit the title as-is (absolute) so search results don't truncate it.
 */
export function pageTitle(title: string): Metadata["title"] {
  return title.length + SUFFIX.length <= TITLE_MAX
    ? title
    : { absolute: truncate(title, TITLE_MAX) };
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 15)).trimEnd()}…`;
}

export function metaDescription(text: string): string {
  return truncate(text.replace(/\s+/g, " ").trim(), DESCRIPTION_MAX);
}

/** Final rendered <title> string (for tests and OG). */
export function renderedTitle(title: Metadata["title"]): string {
  if (typeof title === "string") return `${title}${SUFFIX}`;
  if (title && typeof title === "object" && "absolute" in title) return String(title.absolute);
  return siteConfig.name;
}

export const NOINDEX: Metadata["robots"] = { index: false, follow: true };

const HREFLANG: Record<string, string> = { en: "en-IN", hi: "hi-IN", gu: "gu-IN" };

/**
 * Canonical + hreflang alternates for a path ("/shop/kurtis"). Only LIVE locales are listed
 * (English at "/", future Hindi/Gujarati at "/hi/…", "/gu/…"), plus x-default → English.
 */
export function alternatesFor(
  path: string,
  liveLocales: readonly string[] = routing.locales,
): NonNullable<Metadata["alternates"]> {
  const clean = path === "/" ? "/" : path.replace(/\/+$/, "");
  const forLocale = (l: string) => (l === "en" ? clean : `/${l}${clean === "/" ? "" : clean}`);
  return {
    canonical: clean,
    languages: {
      ...Object.fromEntries(liveLocales.map((l) => [HREFLANG[l] ?? l, forLocale(l)])),
      "x-default": clean,
    },
  };
}

/** Open Graph image entry for the /og/* generators (1200×630 PNG). */
export function ogImage(url: string, alt: string) {
  return { url, width: 1200, height: 630, alt, type: "image/png" };
}
