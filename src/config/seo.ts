/**
 * Crawling configuration. AI crawlers listed here are explicitly ALLOWED in robots.txt (so AI
 * answer engines can read and cite the site) while private areas stay disallowed for everyone.
 * Remove a bot from the list to stop inviting it explicitly (it then falls back to the "*" rule).
 */
export const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
] as const;

/** Never crawl these (also noindex in page metadata). */
export const DISALLOWED_PATHS = ["/admin", "/api/", "/cart", "/checkout", "/order/"] as const;

/** Merchant Center category mapping (Google product taxonomy). */
export const GOOGLE_PRODUCT_CATEGORY = {
  kurtis: "Apparel & Accessories > Clothing > Shirts & Tops",
  "kurta-sets": "Apparel & Accessories > Clothing > Traditional & Ceremonial Clothing",
  "short-kurtas": "Apparel & Accessories > Clothing > Shirts & Tops",
  cosmetics: "Health & Beauty > Personal Care > Cosmetics > Makeup",
} as const;
