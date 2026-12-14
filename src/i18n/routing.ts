import { defineRouting } from "next-intl/routing";

/**
 * Locales that are LIVE (have translated content). Hindi ("hi") and Gujarati ("gu") are planned:
 * add them here only once messages/hi.json and messages/gu.json are translated, so hreflang
 * alternates are never emitted for untranslated duplicates.
 */
export const liveLocales = ["en"] as const;
export const plannedLocales = ["hi", "gu"] as const;

export const routing = defineRouting({
  locales: liveLocales,
  defaultLocale: "en",
  // English stays at "/", future locales at "/hi/...", "/gu/...".
  localePrefix: "as-needed",
  // We emit hreflang ourselves via generateMetadata (alternates.languages + x-default).
  alternateLinks: false,
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];
