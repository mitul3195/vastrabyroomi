# Vastra By RooMi — "Elegance in Every Thread"

Mobile-first storefront for kurtis, 3-piece kurta sets, short kurtas and cosmetics.
Customers pay via **UPI** and confirm on **WhatsApp**; admins verify payments and issue PDF receipts.

> Status: **Phase 8 (structured data, sitemaps, llms.txt, feeds, analytics) complete.** See [PLAN.md](PLAN.md) for the roadmap.
> This README grows with each phase; the deployment guide is finalised in Phase 9.

## Requirements

- Node.js ≥ 20.9 (developed on 22.19), npm 10
- An Appwrite project (Cloud or self-hosted ≥ 1.8) — not needed for local development, which runs on seed data

## Local setup

```bash
npm install
cp .env.example .env.local     # PowerShell: Copy-Item .env.example .env.local
npm run dev                    # http://localhost:3000
```

With `DATA_SOURCE=memory` (default) the site runs entirely on seed fixtures — no backend needed.

### Fill in your business details

All brand, contact, UPI and policy values are read from env vars into `src/config/site.ts`.
Replace every `[placeholder]` in `.env.local` (UPI ID, WhatsApp number, email, address, social URLs, …).
Until the address is real, LocalBusiness structured data and the footer address are automatically hidden.

### Required secrets (production)

`npm start` / Vercel **refuse to take orders** until these server-only secrets are set (in dev an insecure
fallback is used with a warning). Generate each with
`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`:

| Variable              | Used for                                                                     |
| --------------------- | ---------------------------------------------------------------------------- |
| `ORDER_ACCESS_SECRET` | Signs the cookie that lets a customer view their own order page              |
| `PHONE_HASH_SALT`     | Salted hash of phone numbers (order lookup) and IP addresses (rate limiting) |

Recommended: `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (free tier) so rate limits are shared
across Vercel instances; optional: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` for a bot check
on checkout and order lookup.

### How ordering works (customer side)

1. **Checkout** (`/checkout`): delivery details; prices, stock, coupon and shipping are recalculated on the server.
   The order is saved as **Pending payment** with an ID like `VBR-20261129-001`.
2. **Pay** (`/order/<id>`): exact-amount UPI QR, copyable UPI ID, "Pay with UPI app" deep link
   (+ Google Pay / PhonePe / Paytm / BHIM buttons on Android).
3. **Confirm**: customer enters the 12-digit UTR (+ optional screenshot) → order becomes
   **Payment verification pending** → WhatsApp opens with the full pre-filled order message.
4. **Track** (`/track-order`): Order ID + mobile number must both match to see an order.

## Scripts

| Script                               | Purpose                                                  |
| ------------------------------------ | -------------------------------------------------------- |
| `npm run dev`                        | Development server                                       |
| `npm run build` / `npm start`        | Production build / serve                                 |
| `npm run lint` / `npm run typecheck` | ESLint / TypeScript                                      |
| `npm test`                           | Unit tests (Vitest)                                      |
| `npm run test:e2e`                   | End-to-end + accessibility (Playwright)                  |
| `npm run check:secrets`              | Scan the built output for leaked secrets                 |
| `npm run check`                      | lint + typecheck + unit tests + build + secret scan      |
| `npm run seo:check -- <url>`         | Crawl the sitemap and validate SEO basics                |
| `npm run placeholders`               | Regenerate placeholder product images                    |
| `npm run brand-assets`               | Rebuild logo + icons from `assets/brand/logo-source.png` |
| `npm run setup:appwrite`             | Create/update the Appwrite backend                       |
| `npm run seed`                       | Load sample data into Appwrite                           |

## Testing

- **Unit** (`npm test`): pricing, coupons, order IDs, UPI links, WhatsApp messages, catalog query, CSV,
  JSON-LD, schemas, repositories, order/admin services.
- **End-to-end** (`npm run test:e2e`): builds and starts the site on port 3200 in memory mode with test-only
  values (see `playwright.config.ts`), on an emulated Pixel 7. Covers the whole purchase flow (browse → cart →
  checkout → UPI QR/deep link → UTR → WhatsApp message → admin marks paid → PDF receipt → WhatsApp receipt
  link → customer tracks the order), order privacy, the contact form, SEO endpoints and structured data,
  plus **axe WCAG 2.1 AA** checks on 14 page templates. First run: `npx playwright install chromium`.

## Appwrite console checklist

Everything (database, tables, columns, indexes, buckets, team, permissions) is created by a script,
so the console steps are minimal:

1. **Create a project** at [cloud.appwrite.io](https://cloud.appwrite.io) (or your self-hosted Appwrite ≥ 1.8).
   Note the **API endpoint** (e.g. `https://fra.cloud.appwrite.io/v1`) and **Project ID** (Settings).
2. **Create an API key** (Overview → Integrations → API keys) with these scopes:
   `databases.read/write`, `tables.read/write`, `columns.read/write`, `indexes.read/write`,
   `rows.read/write`, `buckets.read/write`, `files.read/write`, `teams.read/write`, `users.read/write`.
   Put it in `.env.local` as `APPWRITE_API_KEY` — **server-only, never `NEXT_PUBLIC_`**.
3. **Add a Web platform** (Overview → Platforms) for your domain and `localhost` (needed later for admin sign-in cookies).
4. Fill `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_API_KEY` (and `NEXT_PUBLIC_APPWRITE_ENDPOINT`) in `.env.local`.
5. Optional: add `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` to create the first admin automatically.
6. Run:
   ```bash
   npm run setup:appwrite   # idempotent — safe to re-run after schema changes
   npm run seed             # uploads sample images, 12 products, 3 sample reviews, 2 coupons
   ```
   Then remove `ADMIN_PASSWORD` from `.env.local`.
7. If you didn't use step 5: create a user under **Auth → Users** and add them to the **Admins** team
   (**Auth → Teams → Admins → Create membership**). Only members of this team can use `/admin`.
8. Switch the app to the real backend: `DATA_SOURCE=appwrite`.
9. **Auth → Security:** keep sign-ups open only if needed (the storefront has no customer accounts) —
   recommended: disable new user sign-ups and use the console to add admins.

What the script creates:

| Resource                              | Access                                                                                                         |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `products` table                      | Row-level security: visible products readable by anyone; writes by `admins` team                               |
| `orders`, `inquiries`                 | Read/update by `admins` only. **Created only by the server** (validated, rate-limited)                         |
| `coupons`, `reviews`                  | `admins` only (storefront reads through the server)                                                            |
| `counters`                            | Server only (atomic order-ID sequence per IST day)                                                             |
| `admin_audit_log`                     | Read by `admins`; written by the server                                                                        |
| Storage bucket (`APPWRITE_BUCKET_ID`) | ONE bucket for all files (free plan allows 1); file security on; `admins` full access; jpg/png/webp/pdf ≤ 5 MB |
| ↳ product images                      | File-level public read                                                                                         |
| ↳ payment screenshots                 | No file permissions → `admins` only; uploaded by the server on the customer's behalf                           |
| ↳ receipts                            | No file permissions → `admins` only; written by the server                                                     |

> Sample data: products, prices and ingredient lists in `src/seed/` are **placeholders** — replace them
> (via the admin panel from Phase 6, or by editing the seed) before launch. Sample reviews are flagged
> `isSample` and are never used in structured data.

## Content to review before launch

Pages are written from the facts in `src/config/site.ts`. Before launch, please check:

| Where                                                              | What                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/content/brand.ts` → `aboutContent`                            | Your brand story, sourcing and quality checks (hidden until filled in). Also set `NEXT_PUBLIC_FOUNDER_NAME` / `NEXT_PUBLIC_FOUNDING_YEAR`.                                                                                                                                         |
| `/shipping-returns` (`src/app/[locale]/shipping-returns/page.tsx`) | Default policies I wrote that you should confirm: refund to the paying UPI ID within 5–7 business days, damaged/wrong items reported within 48 hours, refund of item price if the exchange size is out of stock, shipping refunded only if we cancel or the item is damaged/wrong. |
| `/privacy-policy`, `/terms`                                        | Plain-language, aligned with India's DPDP Act 2023 and Consumer Protection Act 2019 basics — **have a lawyer review them**. Set `NEXT_PUBLIC_CONTACT_EMAIL` (shown as the grievance contact).                                                                                      |
| `src/config/size-chart.ts`                                         | Sample measurements — replace with your garment specs.                                                                                                                                                                                                                             |
| `src/content/blog/*.mdx` + `posts.ts`                              | 6 starter articles by “Team Vastra By RooMi”. Edit freely; bump `updatedAt` when you change one. To add a post: new `.mdx` file + an entry in `posts.ts`.                                                                                                                          |
| `src/content/categories.ts`, `faqs.ts`, `guides.ts`, `home.ts`     | Category copy, FAQs (also used for FAQ rich results), guide steps, home offer.                                                                                                                                                                                                     |

## Admin panel (`/admin`)

- **Sign in:** with Appwrite (`DATA_SOURCE=appwrite`), use an Appwrite user that is a member of the **Admins**
  team (see the console checklist). For local testing without Appwrite, set `ADMIN_DEV_EMAIL` and
  `ADMIN_DEV_PASSWORD` in `.env.local` (memory mode only).
- **Dashboard:** today's orders, payments waiting for verification, orders to ship, verified revenue
  (today / 7 / 30 days) and low-stock variants (≤ 3).
- **Orders:** filter by status and date, search by Order ID or phone. Each order shows the UTR and payment
  screenshot, with buttons for **Mark payment received → Packed → Shipped (courier + tracking) → Delivered**
  and **Cancel**. Every change is recorded with the admin and time (order history + audit log).
- **Mark payment received:** reduces stock, counts the coupon use, sets the estimated delivery date and
  creates the PDF receipt. Then tap **Send receipt on WhatsApp** to open a chat with the customer, pre-filled.
  Cancelling a paid order puts stock back (refund the UPI payment yourself).
- **Receipts:** PDF "payment receipt" (not a GST tax invoice). Customers download it from their order page.
- **Inquiries:** contact-form messages with a WhatsApp reply button and mark resolved/reopen.
- **Products:** add, edit, duplicate (creates a hidden copy with zero stock), hide/show and delete. The
  editor covers price/discount, fabric, sizes, colours (apparel) or shades, ingredients, how-to-use and
  skin types (cosmetics), a stock grid per size × colour or shade, specifications, FAQs, SEO title/description
  and flags (featured, new, best seller). Changes appear in the store immediately.
- **Product images:** up to 6 per product — drag & drop, or camera/gallery on a phone. JPG/PNG/WEBP up to
  5 MB; each photo is resized in the browser to 1200px WEBP plus a 400px thumbnail before upload, with a
  progress bar. Reorder by dragging (or the arrow buttons), choose the main image, edit alt text (filled in
  automatically) and tag a colour/shade so selecting that colour on the product page shows its photos.
  Removed images are deleted from storage when you save (unless another product still uses them).
- **Coupons:** percentage or flat ₹ discount, minimum order, maximum discount, expiry date (end of day, India
  time), usage limit (counted when payment is verified), active/inactive.
- **Bulk import:** Products → Import CSV. Download the template, fill it in a spreadsheet, “Check file” to see
  row-by-row problems, then import. Rows match by slug (update) or create new products; images, FAQs and
  specifications of existing products are kept. “Export all products” gives a CSV backup in the same format.
- WhatsApp sending goes through a `WhatsAppSender` interface (`src/server/whatsapp/sender.ts`); today it builds
  `wa.me` links, and can later be swapped for the WhatsApp Business Cloud API.

## Deployment (Vercel)

**Before you start:** finish the [Appwrite console checklist](#appwrite-console-checklist) (run
`npm run setup:appwrite` and, if you want sample data, `npm run seed` from your computer), and replace the
business placeholders listed under [Content to review before launch](#content-to-review-before-launch).

1. **Push the code to GitHub** (`.env.local` is git-ignored — check `git status` shows no env files).
2. **Import the repository** at [vercel.com/new](https://vercel.com/new). Framework preset: Next.js; keep the
   default build command (`next build`) and output settings. Node.js 22.x (Project → Settings → General).
3. **Environment variables** (Project → Settings → Environment Variables). Copy every name from
   `.env.example`; set them for **Production** (and Preview if you use preview deploys):

   | Group                    | Variables                                                                                                                                                                                               | Notes                                                                                                                                                      |
   | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Site & business (public) | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_BRAND_NAME`, `NEXT_PUBLIC_UPI_ID`, `NEXT_PUBLIC_UPI_PAYEE_NAME`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_CONTACT_EMAIL`, address/hours/social/GST/founder vars | `NEXT_PUBLIC_SITE_URL` = your final `https://` domain, no trailing slash. These are baked in at build time — **redeploy after changing them**.             |
   | Backend (server-only)    | `DATA_SOURCE=appwrite`, `APPWRITE_ENDPOINT`, `APPWRITE_PROJECT_ID`, `APPWRITE_API_KEY`, `NEXT_PUBLIC_APPWRITE_ENDPOINT`                                                                                 | Production builds **fail on purpose** if `DATA_SOURCE` isn't `appwrite`. Never prefix the API key with `NEXT_PUBLIC_`.                                     |
   | Secrets (server-only)    | `ORDER_ACCESS_SECRET`, `PHONE_HASH_SALT`                                                                                                                                                                | Required. Generate as shown in [Required secrets](#required-secrets-production). Changing `PHONE_HASH_SALT` later breaks order lookup for existing orders. |
   | Recommended              | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`                                                                                                                                                    | Shared rate limits across serverless instances (Vercel Marketplace → Upstash, free tier).                                                                  |
   | Optional                 | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_GA4_ID`, `SENTRY_DSN`, `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_BING_SITE_VERIFICATION`                             | Bot check, analytics (after consent), error reporting, search console verification.                                                                        |
   | **Do not set** on Vercel | `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_DEV_EMAIL`, `ADMIN_DEV_PASSWORD`                                                                                                                  | Setup-script and local-only values.                                                                                                                        |

4. **Deploy.** The first build takes ~2 minutes.
5. **Custom domain** (Project → Settings → Domains): add `yourdomain.in` and `www.yourdomain.in`, set one to
   redirect to the other, and follow Vercel's DNS instructions. Make sure `NEXT_PUBLIC_SITE_URL` matches the
   primary domain exactly, then redeploy. HTTPS and HSTS are switched on automatically for `https://` URLs.
6. **Appwrite platform:** in the Appwrite console add a **Web platform** for the production domain (and
   your `*.vercel.app` preview domain if you use it), otherwise admin sign-in is rejected.
7. **Post-deploy checks:**
   - `https://yourdomain/api/health` returns `{"status":"ok","dataSource":"appwrite","database":true,…}`.
   - Place a real ₹1 test order (create a test product or coupon), pay it with UPI, submit the UTR, confirm it in
     `/admin`, download the receipt, then cancel the order. This is the only test that proves your UPI ID,
     WhatsApp number and Appwrite permissions are right.
   - Upload a product photo in `/admin/products` and check it appears on the product page.
   - `npm run seo:check -- https://yourdomain` (all pages should pass).
   - Run [PageSpeed Insights](https://pagespeed.web.dev/) on the home, a category and a product page.
   - Submit `https://yourdomain/sitemap.xml` in Google Search Console and Bing Webmaster Tools, and the
     Merchant feed in Merchant Center — see [SEO-CHECKLIST.md](SEO-CHECKLIST.md).
8. **Later updates:** push to `main` → Vercel deploys automatically. Product, price, stock and coupon changes
   are made in `/admin` and appear without a redeploy. After changing the Appwrite schema in
   `src/server/appwrite/schema.ts`, run `npm run setup:appwrite` again before deploying.

Notes: PDF receipts use bundled fonts (traced into the serverless function by `next.config.ts`); payment
screenshots and receipts are stored in private Appwrite buckets; all prices and totals are recalculated on
the server, so nothing a customer edits in their browser changes what they pay.

## SEO, AEO & GEO

Built in:

| URL                           | What                                                                                                                                                                                                             |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/sitemap.xml`                | Every indexable page with `lastmod` from real content changes, plus product images (image sitemap)                                                                                                               |
| `/robots.txt`                 | Public pages crawlable; `/admin`, `/api/`, `/cart`, `/checkout`, `/order/` blocked; AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended, …) explicitly allowed — edit the list in `src/config/seo.ts` |
| `/llms.txt`, `/llms-full.txt` | Markdown summaries for AI systems, generated from live site data                                                                                                                                                 |
| `/feeds/google-merchant.xml`  | Google Merchant Center feed (one item per size/colour/shade variant)                                                                                                                                             |
| `/og/...`                     | Share images (product: photo + name + price; category; blog; default)                                                                                                                                            |

- **Structured data** on every template: Organization + WebSite (search box) site-wide, Store (once a real
  address is set), Product (offer, shipping, returns; ratings only from real reviews), BreadcrumbList,
  ItemList, FAQPage (matches visible FAQs), BlogPosting, HowTo. Typed builders in `src/lib/jsonld`.
- **Metadata**: titles ≤ 60 chars, descriptions ≤ 155, self-canonicals, `hreflang` en-IN + x-default (Hindi
  and Gujarati are added automatically when those locales go live), noindex on cart/checkout/order/search/admin.
- **Analytics**: set `NEXT_PUBLIC_GA4_ID` to show a cookie notice; GA4 loads only after “Accept”. Events:
  `view_item`, `add_to_cart`, `begin_checkout`, `upi_payment_initiated`, `whatsapp_confirm_click`,
  `contact_whatsapp_click`.
- **Errors**: set `SENTRY_DSN` to send server and page errors to Sentry (dependency-free reporter).
- **Check it**: `npm run seo:check -- https://your-domain` crawls the sitemap and checks titles, descriptions,
  canonicals, hreflang, og:image, JSON-LD validity, alt text, one H1 per page and placeholder leaks.
- **Off-site steps** (Search Console, Merchant Center, Business Profile, social profiles, reviews, backlinks):
  see [SEO-CHECKLIST.md](SEO-CHECKLIST.md).

## Security notes

- Appwrite API keys are server-only (`src/server/env.ts`); ESLint blocks `node-appwrite` imports outside `src/server`.
- `npm run check:secrets` (part of `npm run check`) scans the built client JS and prerendered pages for
  secret values, server-only env var names, `node-appwrite` and key-shaped strings.
- Security headers (CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy) are set in `next.config.ts`.
- Never commit `.env.local`.
