# CLAUDE.md — Vastra By RooMi

Mobile-first e-commerce marketing site for an Indian women's ethnic wear + cosmetics brand.
Flow: browse → cart → checkout → pay via UPI (deep link / QR) → submit UTR → confirm on WhatsApp →
admin verifies → PDF receipt. No customer login, no card forms. Full plan: `PLAN.md`.

## Working agreement

- Built phase by phase (see PLAN.md §9). After each phase: `npm run lint && npm run typecheck && npm test && npm run build`, summarise, then **wait for the user's "continue"**.
- Ask when a requirement is ambiguous; use `[placeholder]` values instead of guessing business facts.
- Never commit secrets. `.env.local` is git-ignored; only `.env.example` is committed.

## Commands

| Command                       | What                                            |
| ----------------------------- | ----------------------------------------------- |
| `npm run dev`                 | Dev server (http://localhost:3000)              |
| `npm run build` / `npm start` | Production build / serve                        |
| `npm run lint`                | ESLint (flat config, next core-web-vitals + TS) |
| `npm run typecheck`           | `tsc --noEmit`                                  |
| `npm test`                    | Vitest unit tests (`tests/unit`)                |
| `npm run format`              | Prettier (with Tailwind class sorting)          |
| `npm run check`               | lint + typecheck + test + build                 |
| `npm run placeholders`        | Regenerate placeholder product images (sharp)   |
| `npm run setup:appwrite`      | Idempotent backend setup (reads `.env.local`)   |
| `npm run seed`                | Upload sample catalog/reviews/coupons           |

## Stack & versions

Next.js 16 (App Router, Turbopack, **`src/proxy.ts` replaces middleware**), React 19, TypeScript strict
(+ `noUncheckedIndexedAccess`), Tailwind CSS 4 (CSS-first tokens in `src/app/globals.css`), shadcn/ui
(Radix via the `radix-ui` package), next-intl 4, Zod 4, Appwrite via `node-appwrite` (TablesDB API).
Bundled Next docs for this exact version: `node_modules/next/dist/docs/` — check them before using an API
you're unsure about (Next 16 renamed/changed several APIs).

## Architecture rules

- **Server Components by default.** Add `"use client"` only for interactivity (cart, gallery, forms, QR).
- **Appwrite is server-only.** `node-appwrite` may be imported only under `src/server/**` (ESLint enforces).
  The browser SDK `appwrite` is banned. Secrets come from `src/server/env.ts` (imports `server-only`).
- **Public config** (brand, NAP, UPI ID, WhatsApp, policy facts) lives only in `src/config/site.ts`.
  Never hardcode these elsewhere. Placeholders look like `[value]`; check with `isPlaceholder()`.
- **Money is integer paise** everywhere (`129900` = ₹1,299). Format with `formatINR()` (`src/lib/format.ts`).
  Totals are always recalculated on the server; the client cart never carries prices.
- **Data access** goes through repository interfaces (`src/server/repositories`) with `memory` and `appwrite`
  adapters, selected by `DATA_SOURCE`. Dev/tests/CI use `memory`.
- **i18n:** English at `/` (`localePrefix: "as-needed"`). Only locales in `liveLocales` are routed; Hindi/Gujarati
  are planned — add them only with real translations. Use `Link`/`redirect` from `@/i18n/navigation`.
  `/admin` and `/api` are not localised.
- **Pages** under `src/app/[locale]/` must call `setRequestLocale(locale)` for static rendering.
- **SEO:** every page gets `generateMetadata` (title ≤ 60 chars, description ≤ 155), one `<h1>`,
  self-canonical; cart/checkout/order/search/admin are `noindex`. JSON-LD via typed helpers in `src/lib/jsonld`;
  never emit ratings from sample reviews.
- **CSP is static** (see `src/config/security-headers.ts`) — a nonce CSP would disable ISR. Add new third-party
  origins there.

## Accessibility & design

WCAG 2.1 AA: ≥ 44px tap targets (`min-h-11`), visible focus (global `:focus-visible`), aria labels on icon-only
controls, `prefers-reduced-motion` respected. Palette tokens: `primary` (maroon), `background` (cream),
`gold` (decorative only — use `gold-text` for text), `whatsapp` (darkened for contrast).
Fonts: Playfair Display (`font-heading`), Poppins (`font-sans`).

## Layout

```
src/app/[locale]/        public pages (root layout w/ header, footer, bottom bar, WhatsApp FAB)
src/app/admin/           admin (own root layout, server-gated)       [Phase 5]
src/app/api/             route handlers (health, orders, lookup, …)
src/components/          ui/ (shadcn), layout/, icons/, …
src/config/              site.ts, navigation.ts, security-headers.ts
src/lib/                 pure, framework-free utilities (unit tested)
src/server/              server-only: env, repositories, services, auth
content/                 MDX blog posts, guides, category copy
scripts/                 setup-appwrite.ts, seed.ts
tests/unit, tests/e2e    Vitest, Playwright
```

## Data layer (Phase 2)

- Zod schemas = domain types: `src/lib/schemas/{product,order,misc,common}.ts`. Stock is **per variant**
  (`variants[]`: apparel size×colour, cosmetics shade), each with its own SKU.
- Repositories: `src/server/repositories/types.ts` (contracts), `memory.ts`, `appwrite.ts`; use
  `getRepositories()` from `@/server/repositories`. Business rules belong in services, not repositories.
- Catalog filtering/sorting/pagination/facets is ONE pure implementation in `src/lib/catalog/query.ts`;
  adapters only load the candidate set (small catalog — revisit past ~2,000 products).
- Appwrite backend is declared in `src/server/appwrite/schema.ts` (tables, columns, indexes, buckets,
  permissions); `scripts/setup-appwrite.ts` applies it. Change the schema there, then re-run setup.
  JSON columns (variants, images, faqs, items, statusHistory…) are validated by Zod in `mappers.ts`.
- Storage is ONE physical bucket (`APPWRITE_BUCKET_ID`; Appwrite free plan = 1 bucket). The logical names
  `product-images` / `payment-screenshots` / `receipts` remain in the repository API; the Appwrite adapter
  maps them all to that bucket and sets per-file permissions via `filePermissions()` (only product images
  are public). Appwrite list calls default to 25 items — pass `Query.limit()` when listing columns/rows.
- Row permissions may only use read/update/delete (Appwrite rejects `create` on a row).
- `unstable_cache` persists in `.next/cache` across restarts; catalog cache keys include the data source
  (`SOURCE_KEY` in `src/server/catalog.ts`) so switching `DATA_SOURCE` never serves the other source's data.
- Orders/inquiries are created only by the server (never public create permission).
- Seed data: `src/seed/*` (no server-only imports so scripts can use it). Reviews there are `isSample`.
- Order IDs: `formatOrderId(seq, date)` in `src/lib/order-id.ts` (IST date) + `counters.next(key)` (atomic
  Appwrite `incrementRowColumn`).
- Shell: Bash heredocs containing apostrophes fail in this environment — write files with the Write tool.

## Storefront (Phase 3)

- Public reads go through `src/server/catalog.ts` (`unstable_cache`, tag `products`/`reviews`, 1h). Admin
  writes must call `revalidateTag("products")`. `quoteCart()` is the uncached, DB-priced cart quote.
- Catalog URLs: `/shop`, `/shop/[category]` with `?q&size&color&fabric&min&max&sort&page`. Filters are a plain
  GET form (no JS); `resolveCatalogQuery()` redirects non-canonical query strings to
  `serializeProductQuery()` output. Filtered/sorted = `noindex,follow` + canonical to the base; `?page=n` is
  self-canonical.
- Titles: use `pageTitle()` from `src/lib/seo.ts` (keeps rendered titles ≤ 60 chars).
- Copy lives in `src/content/` (categories, store FAQs, home). FAQ text there is also the FAQPage schema source.
- Cart: `src/lib/cart/store.ts` (localStorage, refs only, no zod — keep zod out of shared client bundles).
- PDP: `SelectionProvider` shares colour/shade + size between `Gallery` and `PurchasePanel`; `?color=` is
  read client-side so the page stays static (ISR).
- `npm run typecheck` runs `next typegen` first (needed for `PageProps<"/route">` types).
- Sample reviews are displayed only outside production and are labelled.

## Orders & payment (Phase 4)

- Use-cases in `src/server/orders.ts`: `createOrder` (DB prices/stock, coupon, atomic ID), `submitPayment`
  (UTR uniqueness, magic-byte image check, status → `payment_submitted`), `lookupOrder` (Order ID + phone hash).
  They take an optional `{ repos, now }` for tests. Stock is NOT decremented at checkout — do it when the admin
  marks the order paid (Phase 5); coupon `usedCount` likewise increments on paid.
- Customer access to `/order/[id]` = signed httpOnly cookie `vbr_orders` (`src/server/security/order-access.ts`),
  granted on order creation or successful lookup. Never render order details without it.
- Mutations: server actions in `src/app/actions/*` (checkout, coupon quote, lookup) and the multipart route
  `POST /api/orders/[orderId]/payment`. All are rate-limited (`src/server/security/rate-limit.ts`, Upstash or
  in-memory) and honeypot-protected; Turnstile is optional.
- `ORDER_ACCESS_SECRET` and `PHONE_HASH_SALT` are mandatory in production (`next start` throws without them);
  to test a prod build locally, pass test values as env vars.
- Builders: `src/lib/upi.ts` (deep links), `src/lib/whatsapp-message.ts` (customer + receipt messages).
- Client UI: `components/checkout/checkout-form.tsx` (RHF + zod), `components/order/*` (UPI QR via dynamic
  `qrcode` import, screenshot compression via dynamic `browser-image-compression`).

## Ordering mode (WhatsApp ordering is the default)

- `NEXT_PUBLIC_ORDER_MODE` = `whatsapp` (default) | `online`; read via `siteConfig.ordering.mode` /
  `isWhatsAppOrdering()` in `src/config/site.ts`. WhatsApp mode: checkout "Place order" saves the order
  (`pending_payment`, labelled "Order received"), the order page shows "Send order on WhatsApp"
  (`whatsappOrderRequestFor()` → `buildOrderRequestMessage()`), payment is arranged in the chat and the admin
  marks it paid. The UPI QR / UTR form / PhonePe are hidden; `/api/orders/[id]/payment` returns 404 and
  `phonePeEnabled()` is false. Copy (FAQs, guides, brand facts, home/about steps, terms, llms) follows the mode —
  keep both variants when editing. Unit/E2E tests run in WhatsApp mode.
- Sizes: `SIZES` S…XXL, 3XL…6XL (`src/lib/schemas/product.ts`); chart in `src/config/size-chart.ts`
  (+2″ steps beyond XXL — confirm real garment specs with the owner).

## PhonePe gateway (automatic payment confirmation)

- Optional: enabled when `PHONEPE_CLIENT_ID` + `PHONEPE_CLIENT_SECRET` are set (`PHONEPE_ENV` sandbox|production).
  Otherwise the order page shows manual UPI only; with it, manual UPI stays as a fallback in a `<details>`.
- Client (plain HTTP, Standard Checkout v2, UPI-only via `paymentModeConfig` V2): `src/server/payments/phonepe.ts`.
  Use-cases: `src/server/payments/phonepe-orders.ts` (`startPhonePePayment`, `syncPhonePePayment`).
- merchantOrderId = `<orderId>_<base36 time>` (one per attempt; latest stored in `pgMerchantOrderId`).
- NEVER trust the redirect or webhook body: `syncPhonePePayment` always calls the order-status API, requires
  `amount === order.totalPaise` (mismatch → audit `gateway_amount_mismatch`, no auto-confirm), and claims the
  order atomically with `counters.next("pg-paid:<orderId>")` before calling `applyAdminAction` `mark_paid` with
  `gateway` patch (actor `system:phonepe`). The admin action's zod schema strips `gateway`.
- Routes: `POST|GET /api/orders/[orderId]/phonepe` (start / poll; order cookie + rate limit),
  `GET|POST /api/payments/phonepe/return` (PhonePe redirect → 303 to `/order/[id]?payment=phonepe`),
  `POST /api/webhooks/phonepe` (SHA256(username:password) Authorization header).
- UI: `components/order/phonepe-pay.tsx` (button + polling after return).

## Admin (Phase 5)

- Routes: `src/app/admin/` (own root layout, not localised). `login/` is public; everything in `(panel)/` is
  gated by `requireAdmin()` in the layout AND in each page/action/route. `proxy.ts` only does a cookie
  presence redirect — never rely on it alone.
- Auth: `src/server/auth/admin.ts` — Appwrite email/password session (secret in httpOnly `vbr_admin` cookie)
  - `admins` team membership check; memory mode uses `ADMIN_DEV_EMAIL/ADMIN_DEV_PASSWORD`.
- Order operations: `applyAdminAction()` in `src/server/admin/orders.ts` (transitions via `canTransition`,
  history entry with admin ID, audit log). Stock decrements on `mark_paid` (clamped, warnings returned),
  restores on cancel of a paid order. Server actions in `src/app/admin/actions.ts`.
- Receipts: `src/server/receipts/generate.tsx` (@react-pdf/renderer, Poppins latin + devanagari for ₹).
  `serverExternalPackages` + `outputFileTracingIncludes` in `next.config.ts` keep it working on Vercel.
  Served by `/api/receipts/[orderId]` (customer cookie or admin); regenerated if the file is missing.
- WhatsApp outbound: `getWhatsAppSender()` (`src/server/whatsapp/sender.ts`) — wa.me links today.
- Client "mounted"/browser-only values: use `useIsClient()` / `useClientValue()` (`src/lib/use-is-client.ts`),
  never `requestAnimationFrame` (doesn't fire in background tabs).

## Admin catalog (Phase 6)

- Product editor model: `src/lib/admin/product-form.ts` (`ProductFormPayload`, `productToForm`,
  `formToProductInput`); validated server-side with `productInputSchema` (base object + shared
  `refineProduct`; Zod 4 can't `.omit()` a refined schema). Variants/SKUs come from
  `buildVariants()` in `src/lib/catalog/variants.ts` — shared with seed data and CSV import.
- Service: `src/server/admin/products.ts` (save with slug/SKU uniqueness, duplicate, visibility, delete with
  orphaned-image cleanup). Actions in `src/app/admin/product-actions.ts` call `updateTag("products")` +
  `revalidatePath("/[locale]", "layout")` so the storefront updates immediately.
- Images: `components/admin/image-manager.tsx` (browser resize via dynamic `browser-image-compression`, XHR
  upload with progress to `POST /api/admin/uploads`). Memory mode serves files from
  `/api/files/product-images/[id]`; Appwrite mode uses the public bucket URL (`src/server/files.ts`).
- Coupons: `src/server/admin/coupons.ts` (form strings → coupon; expiry = end of chosen IST day).
- CSV: `src/lib/csv.ts` (RFC 4180 + formula-injection escaping), `src/lib/admin/product-csv.ts` (columns,
  record ↔ form), `src/server/admin/product-import.ts` (dry run + import, max 500 rows / 2 MB).
- Forms using `useActionState` with uncontrolled inputs MUST echo submitted values back in the state and use
  them as `defaultValue` — React 19 resets the form after every action, which otherwise wipes input on error.
  For `<select>`, also set `key` from the echoed value (React won't update a select's default after mount).

## Content (Phase 7)

- Content pages use `components/content/blocks.tsx`: `ContentHeader` (breadcrumbs, single H1, answer-first
  lede, last-updated), `Answer` (question heading + 40–60-word direct answer), `Steps`, `DataTable`,
  `ContentLayout` (+ KeyFacts sidebar). Keep this answer-first structure for AEO.
- Brand facts / descriptions (50/100/250 words): `src/content/brand.ts`. Anything `[placeholder]` is never
  published — use `publish()` / `isPlaceholder()`; a test fails if placeholders leak into brand copy.
- Guide steps: `src/content/guides.ts` (same data will feed HowTo schema). FAQ groups: `src/content/faqs.ts`.
- Blog: metadata/FAQs in `src/content/blog/posts.ts`, body in `src/content/blog/<slug>.mdx` (`@next/mdx` +
  `remark-gfm` passed by name for Turbopack; styles in `src/mdx-components.tsx`). MDX bodies start with an
  answer paragraph and use `##` (the page renders the H1). Internal MDX links use next/link (not locale-aware —
  revisit when Hindi/Gujarati go live).
- Contact form: `submitInquiryAction` saves the inquiry, then returns a wa.me link the client opens.
- 404s render the localized not-found via streaming (initial HTML has no H1) — expected; they're noindex.

## SEO / analytics (Phase 8)

- JSON-LD: builders in `src/lib/jsonld/index.ts`, render with `<JsonLd data={...} />` (null entries skipped).
  `Breadcrumbs` emits BreadcrumbList itself; layout emits Organization/WebSite/Store. FAQPage data must be
  the same FAQ items rendered on that page. Product ratings come only from `getProductReviewsForSchema()`.
- Metadata: always `alternates: alternatesFor(path)` (canonical + hreflang from live locales). Pages that set
  `openGraph`/`twitter` must include their own `images` (Next merges metadata shallowly) via `ogImage()`.
- OG images are route handlers under `src/app/og/*` (NOT `opengraph-image` files inside `[locale]` — those
  produce `/en/...` URLs that redirect). Renderer: `src/server/og.tsx`; ₹ needs the separate `PoppinsDeva`
  font family as a fallback.
- `/sitemap.xml`, `/robots.txt` (AI crawler list in `src/config/seo.ts`), `/llms.txt` + `/llms-full.txt`
  (`src/server/llms.ts`), `/feeds/google-merchant.xml` (`src/server/merchant-feed.ts`). `og/`, `feeds` and
  dotted paths are excluded from the locale proxy.
- Analytics: `track()` / `gaItem()` in `src/lib/analytics.ts`; `<Analytics />` (consent banner + gtag after
  consent) in the layout; instrument server-rendered links with `data-track="event"` +
  `data-track-params='{"k":"v"}'`; `<TrackOnMount>` for page-view-style events.
- Errors: `src/instrumentation.ts` → `src/server/monitoring.ts` (Sentry envelope if `SENTRY_DSN`);
  `[locale]/error.tsx` beacons to `/api/client-errors`.
- `npm run seo:check -- <base-url>` crawls the sitemap and validates SEO basics; `npm run brand-assets`
  rebuilds the logo, favicon, Apple icon and receipt logo from `assets/brand/logo-source.png`
  (never edit the generated files directly; react-pdf `<Image>` needs bytes, not a path).
- Tool gotcha: file-writing tools may turn `\uXXXX` escapes into literal characters. For special characters in
  source, build them with `String.fromCharCode` (see `serializeJsonLd`).

## Testing & release (Phase 9)

- E2E: `npm run test:e2e` (Playwright, Pixel 7, port 3200, memory mode, test-only env in
  `playwright.config.ts`). `purchase-flow.spec.ts` is `describe.serial` with ONE shared context (the order
  cookie must survive between steps). wa.me is stubbed with `page.route`. `site.spec.ts` = axe WCAG 2.1 AA
  (serious/critical) on 15 templates + SEO endpoints + contact form. Add new page templates to its list.
- Selectors: `getByRole("alert")` also matches Next's route announcer — filter by text. Prefer
  `getByRole("textbox", { name })` over `getByLabel` when a section is labelled by similar text.
- `reuseExistingServer` is on locally: a stale `next start` on :3200 serves an OLD build after a rebuild —
  kill it first (this also causes "Failed to find Server Action" logs).
- `npm run check` ends with `check:secrets` (`scripts/check-bundle-secrets.ts`): scans `.next/static` +
  prerendered pages. Add new server-only secret names to its `SECRET_VARS`.
- `experimental.inlineCss` is on (removes render-blocking CSS). Lighthouse on localhost: use DevTools
  throttling for realistic LCP; the default simulation over-counts JS on localhost.
- `VERCEL_ENV=production` + `DATA_SOURCE!=appwrite` throws in `src/server/env.ts` (memory mode loses orders).

## Gotchas

- Windows dev machine; a stray `package-lock.json` in the home dir exists, so `turbopack.root` is pinned
  in `next.config.ts`.
- `server-only` is mocked in `tests/unit/setup.ts`.
- Dev server: `allowedDevOrigins` in `next.config.ts` allows 127.0.0.1 and LAN IPs — without it, opening the dev
  site on any host but `localhost` leaves the page non-interactive (scripts blocked, no hydration).
- Never start a second `next dev` while one is running: it writes into `.next/dev` before noticing the lock and
  can corrupt `.next/dev/prerender-manifest.json` (every page then 500s with a JSON SyntaxError). Fix: stop dev,
  delete `.next/dev`, restart.
