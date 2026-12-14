import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/config/site";
import { AI_CRAWLERS, DISALLOWED_PATHS } from "@/config/seo";

/**
 * robots.txt — everything public is crawlable; private areas are disallowed for every bot.
 * Reputable AI crawlers (configurable in src/config/seo.ts) are explicitly allowed so answer
 * engines can read and cite the site.
 */
export default function robots(): MetadataRoute.Robots {
  const disallow = [...DISALLOWED_PATHS];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      { userAgent: [...AI_CRAWLERS], allow: "/", disallow },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
