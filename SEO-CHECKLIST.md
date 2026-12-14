# SEO, AEO & GEO checklist — things you do outside the code

The website handles the technical side (structured data, sitemap, robots.txt, llms.txt, Merchant feed,
share images, answer-first content). These are the **off-site** steps only you can do. Work top to bottom —
the first section matters most.

> **Golden rule — consistent NAP.** Use exactly the same **N**ame, **A**ddress and **P**hone everywhere:
> **Vastra By RooMi** (capital V, B, R, M), the same address format and the same WhatsApp number as in
> `.env.local` / the website footer. Inconsistent spellings weaken how Google and AI systems recognise you.

## 1. Before launch (on the website)

- [ ] Fill every `[placeholder]` in `.env.local` / Vercel env vars (UPI ID, WhatsApp, email, address, Instagram, Facebook, founder, founding year, `NEXT_PUBLIC_SITE_URL` = your real `https://` domain).
- [ ] Replace the placeholder product photos with real ones. (Logo done: to change it, replace `assets/brand/logo-source.png` and run `npm run brand-assets`.)
- [ ] Write your story in `src/content/brand.ts` (`aboutContent`) and review the default policies listed in the README.
- [ ] Remove the 3 sample reviews (they're flagged and never used in rich results, but don't publish fake-looking content).
- [ ] Run `npm run seo:check -- https://your-domain` after deploying and fix anything it reports.

## 2. Google

- [ ] **Google Search Console** — add your domain (Domain property, DNS verification) or URL-prefix property with the HTML-tag method: put the code in `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`. Submit `https://your-domain/sitemap.xml`.
- [ ] Check **Enhancements** in Search Console after a week: Products (merchant listings), Breadcrumbs. Fix any warnings.
- [ ] Test a product page and a blog post in the **Rich Results Test** (search.google.com/test/rich-results) and the **Schema Markup Validator** (validator.schema.org).
- [ ] **Google Merchant Center** — create an account, verify and claim your website, then add a product feed: _Products → Feeds → Scheduled fetch_ with `https://your-domain/feeds/google-merchant.xml` (daily).
  - [ ] Set **shipping** in Merchant Center: ₹99 below ₹999, free from ₹999, handling 1–2 days, transit 3–7 days (match `src/config/site.ts`).
  - [ ] Set the **return policy**: 7-day size exchanges for apparel, cosmetics not returnable once opened.
  - [ ] Enable **free listings** (Shopping tab) — no ad spend needed.
- [ ] **Google Business Profile** (business.google.com) — only if you have a real address customers can visit or a service area. Use the exact NAP; category e.g. "Women's clothing store"; add hours, photos, website, WhatsApp; post new arrivals monthly.
- [ ] **GA4** (optional) — create a property, put the Measurement ID (`G-…`) in `NEXT_PUBLIC_GA4_ID`. Mark `add_to_cart`, `begin_checkout`, `upi_payment_initiated` and `whatsapp_confirm_click` as key events.

## 3. Bing & Apple (also feed ChatGPT search and Siri/Apple Maps)

- [ ] **Bing Webmaster Tools** — import from Google Search Console (one click) or verify with `NEXT_PUBLIC_BING_SITE_VERIFICATION`; submit the sitemap. Bing's index powers several AI assistants.
- [ ] **Bing Places for Business** — import your Google Business Profile.
- [ ] **Apple Business Connect** — claim your listing (Apple Maps, Siri).

## 4. Social profiles (identical brand info everywhere)

- [ ] **Instagram** business profile — same name, bio using your tagline, website link, WhatsApp contact button, highlights for Size guide / How to order / Reviews.
- [ ] **Facebook Page** — same details; link Instagram; turn on the Shop tab if you use Commerce Manager.
- [ ] **Pinterest** business account — claim your website; enable rich pins (they use the site's structured data); create boards per category and pin product images.
- [ ] **YouTube** (optional) — short styling videos ("3 ways to wear a short kurta") link back to blog posts.
- [ ] Add every profile URL to `.env.local` (`NEXT_PUBLIC_INSTAGRAM_URL`, `NEXT_PUBLIC_FACEBOOK_URL`) so they appear in the Organization `sameAs` data.

## 5. WhatsApp Business

- [ ] Use the **WhatsApp Business app** (or API) on the number in `NEXT_PUBLIC_WHATSAPP_NUMBER`.
- [ ] Profile: business name exactly "Vastra By RooMi", category, description, hours, website, email, address.
- [ ] **Catalog**: add your products with prices and links to the product pages.
- [ ] Quick replies for: payment received, shipped (with tracking), size help, exchange steps.
- [ ] Greeting + away messages that mention your business hours.

## 6. Reviews (trust + AI citations)

- [ ] After each delivery, ask for a review on WhatsApp (and on your Google Business Profile if you have one).
- [ ] Add genuine reviews to the site (they appear on product pages and, once real, in Product rich results with stars). Never invent reviews.
- [ ] Reply to every review, good or bad.

## 7. Directories & citations (consistent NAP)

- [ ] IndiaMART / TradeIndia (if you do wholesale), Justdial, Sulekha.
- [ ] Local business directories for your city.
- [ ] Wikidata entry for the brand (once you have independent press coverage) — strongly helps AI entity recognition.

## 8. Links & mentions (authority)

- [ ] Send your **Press & brand facts** page (`/press-and-citations`) to fashion bloggers, Instagram stylists and local media.
- [ ] Offer styling content or gifted products to Indian fashion blogs in exchange for honest reviews (disclosed as gifted).
- [ ] Guest posts: share your fabric guide or "how to choose a kurti by body type" expertise.
- [ ] Get listed in "best kurti brands" / "UPI-friendly shops" round-ups.
- [ ] Answer kurti/size/shade questions on Quora and Reddit (r/IndianFashionAddicts, r/IndianSkincareAddicts) with genuinely helpful answers and an occasional link.

## 9. Generative engines (ChatGPT, Perplexity, Gemini, Claude)

- [ ] Keep `/llms.txt` accurate (it updates automatically from site data).
- [ ] Every few months, ask ChatGPT, Perplexity and Gemini "Where can I buy cotton kurtis online in India?" and "What is Vastra By RooMi?" and check what they say; fix inconsistent facts at the source (website, profiles, directories).
- [ ] Publish one useful, original, dated guide or blog post per month (new arrivals, festive edits, fabric care) and update `updatedAt` when you refresh an article.

## 10. Ongoing (monthly)

- [ ] Search Console: coverage errors, top queries, pages losing clicks.
- [ ] Merchant Center: disapproved items (usually image or price mismatches).
- [ ] Run `npm run seo:check -- https://your-domain` after big content changes.
- [ ] Refresh the home page offer and "New arrivals" so the site stays fresh.
