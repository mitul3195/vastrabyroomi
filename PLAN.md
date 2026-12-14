# Vastra By RooMi — Implementation Plan (Phase 0)

> Status: **Draft — awaiting approval.** No application code is written until this plan is approved.
> Last updated: 2026-11-29

---

## 1. Goals & non-goals

**Goal:** A fast, SEO/AEO/GEO-optimised, mobile-first storefront for Vastra By RooMi where customers browse → add to cart → pay via UPI (deep link / QR) → submit UTR → confirm on WhatsApp, and a protected admin panel where staff verify payments, manage orders/products, and issue PDF receipts.

**Non-goals (v1):** customer accounts, card/net-banking gateways, automatic payment reconciliation (UPI is verified manually by admin), automatic WhatsApp sending (abstracted behind `WhatsAppSender`, `wa.me` implementation only), GST tax invoices (we issue a _payment receipt/acknowledgement_, see Risks).

---

## 2. Tech stack (versions checked on npm today; pinned at install)

| Concern            | Choice                                                                                                                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework          | **Next.js 16.4** (App Router, RSC by default, ISR + on-demand `revalidateTag`), **React 19.3**                                                                                                                 |
| Language           | TypeScript `strict` + `noUncheckedIndexedAccess`                                                                                                                                                               |
| Styling / UI       | **Tailwind CSS 4.3** (CSS-first `@theme` tokens), **shadcn/ui** (Radix primitives), `lucide-react` icons                                                                                                       |
| Fonts              | `next/font/google`: Playfair Display (headings), Poppins (body), `display: swap`, subset `latin` + `devanagari` ready                                                                                          |
| Backend            | **Appwrite** (Cloud or self-hosted ≥ 1.8) via **`node-appwrite` 32** on the server only. Note: SDK 32 uses the _TablesDB_ API (tables / rows / columns); this plan says "collection" = table, "document" = row |
| Validation / forms | **Zod 4**, **React Hook Form 7** + `@hookform/resolvers`                                                                                                                                                       |
| i18n               | **next-intl 4**, `localePrefix: "as-needed"` (English at `/`, `/hi`, `/gu` later)                                                                                                                              |
| QR / PDF / images  | `qrcode` (client, dynamic import), `@react-pdf/renderer` (server, receipts), `browser-image-compression` (client), `sharp` (Next image optimisation)                                                           |
| Content            | MDX files in repo for blog + guides (`content/`), parsed with `next-mdx-remote/rsc` + `gray-matter`                                                                                                            |
| Tests              | **Vitest 5** (unit), **Playwright 1.65** (E2E), `@axe-core/playwright` (a11y smoke)                                                                                                                            |
| Lint/format        | ESLint (next config + `jsx-a11y`), Prettier + `prettier-plugin-tailwindcss`                                                                                                                                    |
| Package manager    | **npm** (already installed; Node 22.19)                                                                                                                                                                        |
| Deploy             | Vercel (web) + Appwrite Cloud (backend)                                                                                                                                                                        |

---

## 3. High-level architecture

```
Browser (minimal JS: cart, gallery, filters drawer, QR, forms)
   │  HTML via RSC/ISR            │  mutations (fetch / server actions)
   ▼                              ▼
Next.js on Vercel ───────────────────────────────────────────────
 • app/ (RSC pages, generateMetadata, JSON-LD, sitemaps, feeds)
 • src/server/  ← ONLY place that imports node-appwrite + API key
     repositories/ (products, orders, coupons, inquiries, reviews…)
     services/     (pricing, order creation, counter, lookup, receipts)
     auth/         (admin session cookie, team check)
     rate-limit/, turnstile/, whatsapp/
 • proxy.ts (Next 16 name for middleware: admin gate, locale)
   │ server SDK + API key (env, never NEXT_PUBLIC_)
   ▼
Appwrite: TablesDB · Storage · Auth (admins only) · Teams · Functions
```

**Key principle:** the browser never talks to Appwrite directly with privileged access. All reads of catalog data happen in RSC on the server (cached via ISR); all writes go through validated server endpoints. The public bundle contains no API key (verified in Phase 9 by grepping `.next/static`).

**Where business logic runs** — see Open Question Q1. Default: domain logic lives in pure, framework-free TS modules (`src/server/services/*`) executed in Next.js route handlers / server actions; the same modules are bundled into thin **Appwrite Function** wrappers (`functions/*`) for the operations the brief lists, so either runtime can be used and logic is tested once.

**Data-source adapter:** repositories implement an interface with two adapters — `appwrite` (production) and `memory` (seed fixtures). `DATA_SOURCE=memory` lets the site, unit tests and Playwright E2E run with zero backend; CI therefore doesn't need an Appwrite project.

---

## 4. Folder structure

```
vastra-by-roomi/
├─ CLAUDE.md  PLAN.md  README.md  SEO-CHECKLIST.md  .env.example
├─ content/
│  ├─ blog/*.mdx                 # 6 starter articles (author, date, updated)
│  ├─ guides/*.mdx               # how-to-order, how-to-pay-with-upi, size/fabric/shade guides
│  └─ categories/*.mdx           # 200–400 word category intros, buying guide, FAQs, key facts
├─ functions/                    # Appwrite Function wrappers (create-order, lookup-order, …)
├─ messages/ en.json (hi.json, gu.json later)
├─ public/ (logo, placeholder product images, icons, og-default)
├─ scripts/
│  ├─ setup-appwrite.ts          # idempotent: DB, tables, columns, indexes, buckets, team, perms
│  ├─ seed.ts                    # 12 products, 3 sample reviews, coupons, counters
│  └─ import-products-csv.ts     # CLI twin of admin CSV import
├─ src/
│  ├─ app/
│  │  ├─ [locale]/(store)/       # public pages (layout: header, footer, bottom bar, WA FAB)
│  │  │  ├─ page.tsx  shop/  shop/[category]/  product/[slug]/  search/
│  │  │  ├─ cart/  checkout/  order/[orderId]/  track-order/  contact/
│  │  │  ├─ about/ shipping-returns/ privacy-policy/ terms/ faq/ size-guide/
│  │  │  ├─ fabric-guide/ shade-guide/ how-to-order/ how-to-pay-with-upi/
│  │  │  ├─ blog/ blog/[slug]/  press-and-citations/
│  │  │  └─ not-found.tsx
│  │  ├─ admin/                  # not localised; noindex; server-gated
│  │  │  ├─ login/ (dashboard) orders/ orders/[id]/ products/ products/[id]/
│  │  │  └─ inquiries/ coupons/ import/
│  │  ├─ api/ health/ orders/ orders/[id]/payment/ lookup/ inquiries/ coupons/apply/
│  │  │      receipts/[orderId]/ admin/* (uploads, status, csv)
│  │  ├─ feeds/google-merchant.xml/route.ts
│  │  ├─ sitemap.ts  sitemap-images.xml/route.ts  robots.ts
│  │  ├─ llms.txt/route.ts  llms-full.txt/route.ts
│  │  └─ opengraph-image routes (product, category)
│  ├─ components/ ui/ (shadcn) layout/ product/ cart/ checkout/ admin/ seo/
│  ├─ config/ site.ts (typed brand/NAP/UPI/WhatsApp/policies) env.ts (Zod-validated env) seo.ts
│  ├─ lib/
│  │  ├─ pricing.ts  upi.ts  whatsapp-message.ts  order-id.ts  format.ts (₹, en-IN)
│  │  ├─ schemas/ (Zod: product, order, checkout, inquiry, coupon, csv)
│  │  ├─ jsonld/ (typed builders: organization, website, store, product, breadcrumb,
│  │  │           itemList, faqPage, article, howTo)
│  │  └─ analytics.ts (consent-aware GA4 events)
│  ├─ server/ (see §3)
│  ├─ i18n/ routing.ts request.ts
│  └─ proxy.ts
└─ tests/ unit/  e2e/
```

---

## 5. Data model (Appwrite TablesDB, database `vastra`)

Complex nested data (images, FAQs, variants, line items) is stored as **validated JSON strings** — fewer round-trips than relationships, fully validated with Zod on read and write.

### `products`

| Column                                     | Type                                                     | Notes                                        |
| ------------------------------------------ | -------------------------------------------------------- | -------------------------------------------- |
| name, slug                                 | string                                                   | `slug` unique index                          |
| category                                   | enum `kurtis \| kurta-sets \| short-kurtas \| cosmetics` | index                                        |
| price, discountPrice                       | integer (paise)                                          | all money stored as integer paise            |
| description                                | string (long, sanitised markdown)                        |                                              |
| fabric, careInstructions                   | string?                                                  | apparel                                      |
| sizes                                      | string[]                                                 | `S M L XL XXL` (apparel)                     |
| colors                                     | JSON `[{name, hex}]`                                     |                                              |
| shades                                     | JSON `[{name, hex, skinTone?}]`                          | cosmetics                                    |
| ingredients, howToUse, skinTypes           | string / string[]                                        | cosmetics                                    |
| variants                                   | JSON `[{sku, size?, color?, shade?, stock}]`             | see **Q2** (stock granularity)               |
| stock                                      | integer                                                  | product-level total (derived if per-variant) |
| sku, tags[]                                | string                                                   | sku unique                                   |
| images                                     | JSON `[{fileId, thumbId, alt, color?, order, isMain}]`   | ≤ 6                                          |
| faqs                                       | JSON `[{q, a}]`                                          | rendered + FAQPage schema                    |
| seoTitle, metaDescription                  | string?                                                  | admin overrides                              |
| isFeatured, isNew, isBestSeller, isVisible | boolean                                                  | indexes                                      |
| publishedAt, contentUpdatedAt              | datetime                                                 | drives sitemap `lastmod`                     |

Indexes: `slug` (unique), `category+isVisible`, `isFeatured`, `isNew`, `isBestSeller`, fulltext on `name`, `price`.
Permissions: table `read("any")` **with row-level security** so hidden products are unreadable publicly; writes: `team:admins` only.

### `orders` (no public permissions at all)

`orderId` (unique, `VBR-YYYYMMDD-###`), `status` enum (`pending_payment` → `payment_submitted` → `paid` → `packed` → `shipped` → `delivered`, `cancelled`), `customer` JSON (name, phone E.164, address, pincode, city, state, notes), `phoneHash` (indexed, for lookup), `items` JSON (snapshot: productId, name, slug, sku, size, color/shade, qty, unitPrice, lineTotal, image), `subtotal`, `discount`, `shipping`, `total` (paise), `couponCode?`, `utr?` (unique index when set), `screenshotFileId?`, `trackingNumber?`, `courier?`, `receiptFileId?`, `paidAt?`, `estimatedDeliveryAt?`, `statusHistory` JSON, timestamps. Indexes: `orderId`, `status+$createdAt`, `phoneHash`.

### Other tables

- **`inquiries`** — name, phone, type enum, message, status (`open|resolved`), resolvedBy/At. Public create via server endpoint only.
- **`coupons`** — code (unique, upper-case), type (`percent|flat`), value, minOrder, maxDiscount?, expiresAt, usageLimit, usedCount, isActive.
- **`reviews`** — productId, authorName, city?, rating 1–5, title, body, date, `isSample` (excluded from schema), `isApproved`.
- **`counters`** — `$id = order-YYYYMMDD`, `value` integer; incremented **atomically** (Appwrite's increment-column operation). Unique index on `orders.orderId` + retry is the second line of defence.
- **`admin_audit_log`** — adminId, action, entity, entityId, before/after JSON, timestamp, ip hash.
- **`rate_limits`** — key, windowStart, count (only if Q4 = Appwrite-backed).

### Storage buckets

| Bucket                | Read                                                 | Create                        | Limits                                                           |
| --------------------- | ---------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------- |
| `product-images`      | any                                                  | team:admins                   | jpg/png/webp, 5 MB, 1200px main + 400px thumb (client-generated) |
| `payment-screenshots` | team:admins                                          | **server only** (see Risk R3) | jpg/png/webp, 5 MB                                               |
| `receipts`            | team:admins (served to customers via verified route) | server                        | pdf                                                              |

### Teams & auth

Team `admins`. Admin login posts to a server action → `account.createEmailPasswordSession` via admin client → session secret stored in an **httpOnly, Secure, SameSite=Lax** cookie. `proxy.ts` rejects `/admin/*` without the cookie; every admin page/action additionally calls `requireAdmin()` which verifies the session and `admins` team membership server-side.

---

## 6. Key flows

### 6.1 Checkout → UPI → WhatsApp

1. Cart lives client-side (localStorage, tiny store); contains only `{productId, variantSku, qty}` — **never prices**.
2. `/checkout` (single page, RHF + Zod): name, mobile (10-digit Indian), address, pincode (6-digit), city, state (select), notes, optional coupon. Honeypot + optional Turnstile.
3. `POST /api/orders` → `createOrder()`: re-validate input, load products server-side, check visibility + stock, recompute subtotal/discount/shipping/total, apply coupon, allocate order ID via atomic counter, save `pending_payment`, set a signed `order_access` cookie (HMAC, 7 days) so the creator can view the order without re-entering their phone.
4. Payment screen (same page step / `/order/[id]?step=pay`): amount, UPI ID + copy, QR (dynamic import) for `upi://pay?pa=…&pn=…&am=…&cu=INR&tn=<OrderID>`, generic "Pay with UPI app" button + GPay (`tez://upi/pay?…`), PhonePe (`phonepe://pay?…`), Paytm (`paytmmp://pay?…`), BHIM (`upi://` generic) — app buttons shown on Android only, generic fallback everywhere, desktop shows QR first.
5. "I've Paid – Confirm on WhatsApp": UTR (exactly 12 digits) + optional screenshot (client-compressed) → `POST /api/orders/[id]/payment` → status `payment_submitted` → open `wa.me/<WHATSAPP_NUMBER>?text=<encoded message>` with order ID, customer, address, itemised list, total, UTR, IST timestamp.
6. Clear notice: _"Your order is confirmed only after we verify your payment."_

### 6.2 Track order / order page

`/track-order` and `/order/[orderId]`: Order ID + phone → `lookupOrder()` matches `orderId` **and** phone hash, returns a minimal DTO (no internal IDs, masked address), rate-limited. Success sets the `order_access` cookie; receipt download available when `paid`.

### 6.3 Admin: mark paid → receipt → WhatsApp

`Mark Payment Received` → status `paid`, `paidAt`, estimated delivery = paidAt + configured days → generate PDF with `@react-pdf/renderer` → store in `receipts` → audit log → revalidate. "Send Receipt on WhatsApp" uses `WhatsAppSender` interface:

```ts
interface WhatsAppSender {
  sendReceipt(order: OrderDTO, receiptUrl: string): Promise<SendResult>;
}
// v1: WaMeLinkSender → returns a wa.me URL for the admin to tap
// later: CloudApiSender (WhatsApp Business Cloud API) — swap via env
```

Every status change appends to `statusHistory` and `admin_audit_log` with adminId + timestamp.

### 6.4 Admin image upload

Drag-and-drop + `<input accept="image/*" capture>` → client validation (type, ≤5 MB) → compress/resize to 1200px WebP + 400px thumb → upload through `/api/admin/uploads` (session-checked) with progress (XHR) → reorder (dnd-kit, keyboard accessible), set main, per-image alt (default `"{name} – {color} {category}"`), colour tag, delete with confirm. Selecting a colour on the PDP swaps to images tagged with that colour.

---

## 7. Routes, rendering & indexing

| Route                                                                                                             | Rendering                                 | Index                                                                            | Schema                                                             |
| ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `/`                                                                                                               | ISR 1h + on-demand                        | ✅                                                                               | Organization, WebSite+SearchAction, (Store), FAQPage               |
| `/shop`, `/shop/[category]`                                                                                       | ISR; filters via `searchParams` (dynamic) | ✅ base; filtered = `noindex,follow`, canonical → base; `?page=n` self-canonical | BreadcrumbList, ItemList, FAQPage                                  |
| `/product/[slug]`                                                                                                 | ISR + `generateStaticParams`              | ✅                                                                               | Product (+ rating only from real reviews), BreadcrumbList, FAQPage |
| `/search`                                                                                                         | dynamic                                   | ❌ noindex                                                                       | —                                                                  |
| `/cart`, `/checkout`, `/order/*`, `/track-order`                                                                  | dynamic                                   | ❌ noindex (track-order indexable? see note)                                     | HowTo on checkout help                                             |
| Guides, about, policies, faq, press                                                                               | static                                    | ✅                                                                               | FAQPage / HowTo / Breadcrumb                                       |
| `/blog`, `/blog/[slug]`                                                                                           | static                                    | ✅                                                                               | BlogPosting, Breadcrumb                                            |
| `/admin/*`, `/api/*`                                                                                              | dynamic                                   | ❌ + robots disallow                                                             | —                                                                  |
| `/sitemap.xml`, `/sitemap-images.xml`, `/robots.txt`, `/llms.txt`, `/llms-full.txt`, `/feeds/google-merchant.xml` | ISR                                       | —                                                                                | —                                                                  |

Filters URL shape (crawlable `<a>` links, no JS required): `/shop/kurtis?size=M&color=maroon&fabric=cotton&min=500&max=1500&sort=price-asc&page=2`.

---

## 8. SEO / AEO / GEO implementation summary

- `generateMetadata` everywhere with templates in `src/config/seo.ts` (title ≤ 60, description ≤ 155, enforced by a unit test over all static routes + seed products).
- Typed JSON-LD builders in `src/lib/jsonld/*` with unit tests (parses, required fields, no rating when only sample reviews).
- Dynamic OG images via `next/og` (product cover + name + ₹ price; category).
- `robots.ts` driven by a configurable `AI_CRAWLERS` list (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended, Applebot-Extended) — allowed, while `/admin`, `/api`, `/cart`, `/checkout`, `/order` are disallowed for all.
- `llms.txt` / `llms-full.txt` generated from `site.ts`, categories, policies and MDX guides.
- Answer-first content blocks: question H2/H3 + 40–60-word answer component, "Key facts" block, "Last updated" stamps, comparison tables (fabric guide), size charts, step lists.
- hreflang: `en`, `x-default` now; `hi`/`gu` emitted **only for locales with real translated content** (flag in config) to avoid hreflang errors.
- Google/Bing verification + GA4 via env; GA4 loads only after consent (custom lightweight banner), events: `view_item`, `add_to_cart`, `begin_checkout`, `upi_payment_initiated`, `whatsapp_confirm_click`, `contact_whatsapp_click`.
- Security headers in `next.config.ts`: static CSP (a nonce CSP would force dynamic rendering and disable ISR; decided in Phase 1), `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, HSTS, `X-Content-Type-Options`.

---

## 9. Phases (each ends with `npm run lint && npm run typecheck && npm run build` + summary + wait for "continue")

| #   | Phase                    | Deliverables                                                                                                                                                                                                                                                                                  |
| --- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Foundation**           | Next 16 scaffold, TS strict, Tailwind 4 theme (maroon/cream/gold), shadcn, fonts, `site.ts`, `env.ts`, next-intl, layout shell (header, footer, sticky bottom bar, WhatsApp FAB, skip link), security headers, ESLint/Prettier/Vitest, CLAUDE.md, README skeleton, `.env.example`, `git init` |
| 2   | **Backend & data layer** | Zod schemas, repository interfaces + memory & Appwrite adapters, `setup-appwrite.ts`, `seed.ts` (12 products, 3 sample reviews), placeholder images, pricing/money utils + tests                                                                                                              |
| 3   | **Catalog**              | Home, `/shop`, `/shop/[category]` (filters, sort, pagination), PDP (gallery w/ zoom+swipe, variants, size chart, cosmetics fields, FAQ, related), search, 404, cart                                                                                                                           |
| 4   | **Checkout & orders**    | Checkout form, `createOrder`, atomic order IDs, coupons, UPI screen (QR, deep links), UTR + screenshot, WhatsApp builder, order page, track-order, rate limiting, honeypot/Turnstile + tests                                                                                                  |
| 5   | **Admin core**           | Auth + middleware + `requireAdmin`, dashboard, orders list/detail, status transitions + audit log, receipt PDF, `WhatsAppSender`, inquiries                                                                                                                                                   |
| 6   | **Admin catalog**        | Product CRUD (duplicate/hide), image uploader (compress, thumb, progress, reorder, main, alt, colour tags), coupons CRUD, CSV bulk import                                                                                                                                                     |
| 7   | **Content**              | Contact (WhatsApp + inquiry form + quick topics), about, policies (DPDP-aware privacy), FAQ, guides (how-to-order, UPI, size, fabric, shade), category copy, 6 blog posts, press/fact sheet                                                                                                   |
| 8   | **SEO/AEO/GEO & ops**    | Metadata templates, JSON-LD on all templates, sitemaps (+images), robots, llms.txt, OG images, Merchant feed, hreflang, consent + GA4, Sentry (optional), `/api/health`, SEO-CHECKLIST.md                                                                                                     |
| 9   | **QA & hardening**       | Full unit suite, Playwright E2E (browse → cart → checkout → UPI → WhatsApp link) on memory adapter, axe checks, Lighthouse mobile runs, bundle secret scan, acceptance checklist report, README deployment guide                                                                              |

---

## 10. Risks & mitigations

| #   | Risk                                                                                                                                                                                                                   | Mitigation                                                                                                                                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **UPI deep links are unreliable**: app-specific schemes change, iOS often ignores `upi://`, some apps block `am` pre-fill for non-merchant (personal) VPAs, and payments to personal VPAs above limits may be flagged. | Always show QR + copyable UPI ID as primary fallback; app buttons only on Android; recommend a **merchant/business UPI ID**. Manual UTR verification remains the source of truth.              |
| R2  | Manual verification → fake UTRs / screenshots.                                                                                                                                                                         | UTR unique index, status stays `payment_submitted` until admin confirms against bank/UPI app; copy makes "confirmed only after verification" explicit.                                         |
| R3  | Brief asks `payment-screenshots` bucket "anyone can create" — enables anonymous spam uploads straight to storage, and Vercel functions have a **4.5 MB request-body limit** (screenshots up to 5 MB).                  | Compress screenshots client-side (≤ ~1 MB), upload via a rate-limited server route that writes with the API key; bucket create stays server-only. Deviation from brief — flagged for approval. |
| R4  | Atomic order-ID counter: Appwrite has no classic multi-row transactions on all deployments.                                                                                                                            | Use atomic increment operation on `counters` row (Appwrite ≥ 1.8) + unique index on `orderId` + retry. Self-hosted < 1.8 → fall back to Appwrite Function with retry loop.                     |
| R5  | Appwrite Cloud **image transformations** (preview API) are plan-limited.                                                                                                                                               | Don't depend on them: generate thumbs client-side, serve via `next/image` (Vercel optimisation, AVIF/WebP).                                                                                    |
| R6  | Lighthouse ≥ 95 on every category for mobile is aggressive (third-party scripts, large hero).                                                                                                                          | RSC-first, no client data fetching on public pages, LCP image `priority` + AVIF, GA4 deferred and consent-gated, dynamic import of QR/zoom/PDF, font subsetting.                               |
| R7  | Receipt vs **GST tax invoice**: a GST invoice has statutory fields (HSN, tax split, invoice series).                                                                                                                   | v1 issues a "Payment Receipt". If GSTIN is supplied and you need tax invoices, that's a separate scoped feature.                                                                               |
| R8  | Placeholder business data in structured data (fake address/phone) harms trust/SEO if deployed.                                                                                                                         | `site.ts` validation: build warns (and `LocalBusiness` schema is omitted) while values are placeholders; prod build fails if required NAP fields are unset.                                    |
| R9  | Sample reviews could leak into schema.                                                                                                                                                                                 | `isSample` flag excluded from schema + unit test asserting no `aggregateRating` from samples.                                                                                                  |
| R10 | i18n hreflang for untranslated locales creates duplicate/incorrect signals.                                                                                                                                            | Structure ready, alternate links only for enabled locales.                                                                                                                                     |
| R11 | Rate limiting on serverless needs shared state.                                                                                                                                                                        | See Q4.                                                                                                                                                                                        |
| R12 | DPDP Act compliance: collecting phone/address.                                                                                                                                                                         | Minimal fields, purpose statement at checkout, retention note in privacy policy, grievance contact, no third-party trackers before consent. Legal review recommended — I am not a lawyer.      |

---

## 11. Open questions (defaults in **bold** — reply "approved" to accept all defaults)

1. **Q1 — Where should server logic run?**
   **(a) Next.js server (route handlers / server actions) with logic in pure TS services, plus thin Appwrite Function wrappers generated from the same code (deployable but not required).** Lower latency (no function cold starts), one deploy, one test suite.
   (b) Appwrite Functions as the only runtime for create-order / lookup / mark-paid / receipt / coupon; Next calls them via `createExecution`.
2. **Q2 — Stock granularity:** **per variant (size × colour for apparel, per shade for cosmetics)** or a single stock number per product?
3. **Q3 — Cash on Delivery:** **not offered (UPI only; FAQ says so)** or offered (adds a COD path skipping UPI)?
4. **Q4 — Rate-limit store:** **Upstash Redis (free tier, via env; in-memory fallback in dev)** or an Appwrite `rate_limits` table (no extra service, slower)?
5. **Q5 — Shipping & policy facts** needed for schema/FAQ (placeholders until you supply): shipping fee & free-shipping threshold (default **₹99, free above ₹999**), delivery time (default **3–7 business days**), return/exchange window (default **7 days, exchange for size; cosmetics non-returnable once opened**), dispatch time (default **1–2 business days**).
6. **Q6 — Hindi/Gujarati:** **structure only now (English content)**, or should I also translate UI strings into hi/gu in Phase 8?
7. **Q7 — Blog & guides storage:** **MDX files in the repo** (fast, versioned; edits need a deploy) or editable from the admin panel (adds a `posts` table + editor)?
8. **Q8 — Brand assets:** do you have a logo (SVG preferred), founder name, founding year, and real product photos? Defaults: **text wordmark logo + neutral placeholder images, founder/year marked `[PLACEHOLDER]`.**
9. **Q9 — Appwrite:** **Appwrite Cloud** (default) or self-hosted (version?) — affects R4/R5.
