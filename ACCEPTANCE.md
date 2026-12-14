# Acceptance report — Vastra By RooMi

Verified on 29 Nov 2026 against a local production build (`next build && next start`, memory data source,
test-only UPI/WhatsApp values). Appwrite Cloud has **not** been connected yet — items that depend on it are
marked.

| #   | Requirement                                                                                 | Result                        | Evidence                                                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Full flow: browse → cart → checkout → UPI → UTR → WhatsApp → admin verifies → receipt       | ✅ Pass                       | `tests/e2e/purchase-flow.spec.ts` (5 serial steps) + manual browser walkthroughs in Phases 4–5                                                                                                           |
| 1a  | Exact-amount UPI QR + deep links (`pa`, `pn`, `am`, `cu=INR`, `tn=<Order ID>`), app buttons | ✅ Pass                       | E2E asserts the link parameters and the Google Pay `tez://` link; unit tests in `tests/unit/upi-and-messages.test.ts`                                                                                    |
| 1b  | UTR validation (12 digits, unique) + optional screenshot                                    | ✅ Pass                       | E2E (bad UTR rejected); unit tests for uniqueness and image magic bytes                                                                                                                                  |
| 1c  | Pre-filled WhatsApp confirmation message                                                    | ✅ Pass                       | E2E checks Order ID, name, phone, items and UTR in the `wa.me` text                                                                                                                                      |
| 1d  | Admin marks paid → stock decremented → PDF receipt → WhatsApp receipt link                  | ✅ Pass                       | E2E downloads `/api/receipts/<id>` (valid `%PDF-`) and checks the `wa.me/91<phone>` link; unit tests for stock and coupon counting                                                                       |
| 1e  | Order privacy (another browser can't see the order without the phone number)                | ✅ Pass                       | E2E "another browser must verify…"                                                                                                                                                                       |
| 1f  | Track order by Order ID + phone                                                             | ✅ Pass                       | E2E (wrong phone rejected, correct phone shows the paid order + receipt)                                                                                                                                 |
| 2   | Contact page opens WhatsApp and saves the inquiry                                           | ✅ Pass                       | E2E contact test; inquiry visible in `/admin/inquiries` (Phase 7 walkthrough)                                                                                                                            |
| 3   | Image upload works                                                                          | ✅ Pass (local) / ⏳ Appwrite | Phase 6 walkthrough: a 1600×2000 JPG became a 960×1200 WEBP + thumbnail with a progress bar. Upload to the Appwrite bucket is untested until the backend is connected.                                   |
| 4   | Server-side price validation                                                                | ✅ Pass                       | The client cart holds only product/variant refs; `createOrder` reprices from the database (unit tests cover tampered input).                                                                             |
| 5   | No Appwrite keys in the client                                                              | ✅ Pass                       | ESLint bans `node-appwrite` outside `src/server`; `npm run check:secrets` scans 38 client files + 250 prerendered pages (verified it fails on a planted key).                                            |
| 6   | Lighthouse mobile ≥ 95 (Perf/A11y/BP/SEO) on home, category, product                        | ⚠️ Partial                    | A11y **100**, Best Practices **100**, SEO **100** on all three. Performance: see below.                                                                                                                  |
| 7   | Valid JSON-LD                                                                               | ✅ Pass                       | `npm run seo:check` parses every block on 38 pages; E2E checks Product / BreadcrumbList / FAQPage / Organization / WebSite; no ratings from sample reviews. Run Google's Rich Results Test after deploy. |
| 8   | sitemap.xml, robots.txt, llms.txt present                                                   | ✅ Pass                       | E2E checks status + content type for sitemap, robots, llms.txt, llms-full.txt, Merchant feed, OG image                                                                                                   |
| 9   | No missing alt text, one H1 per page, correct canonicals                                    | ✅ Pass                       | `npm run seo:check`: **all 38 sitemap pages passed**                                                                                                                                                     |
| 10  | WCAG 2.1 AA                                                                                 | ✅ Pass                       | axe (serious + critical) on 14 templates: 0 violations                                                                                                                                                   |
| 11  | Tests pass                                                                                  | ✅ Pass                       | Unit: **114/114** (14 files). E2E: **22/22**, two consecutive runs. `npm run check` green.                                                                                                               |
| 12  | README complete (setup + deployment)                                                        | ✅ Pass                       | `README.md`: local setup, secrets, Appwrite checklist, admin guide, Vercel deployment, post-deploy checks                                                                                                |

## Lighthouse performance (mobile, Lighthouse 13.6, local laptop)

| Page     | Default "simulated" throttling (3 runs) | DevTools throttling (2 runs) | LCP (DevTools) |
| -------- | --------------------------------------- | ---------------------------- | -------------- |
| Home     | 79 · 87 · 94                            | 95 · 95                      | 1.6 s          |
| Category | 88 · 85 · 86                            | 95 · 91                      | 1.4–1.5 s      |
| Product  | 91 · 87 · 90                            | 96 · 80                      | 1.6 s          |

CLS is 0 everywhere. What holds Performance back:

- **Simulated LCP (~3.4 s).** On localhost every script arrives before the first paint, so Lighthouse's
  simulation counts all JS as blocking LCP. With a really throttled connection (DevTools mode) the hero
  paints at about 1.5 s. Expect PageSpeed Insights on the deployed site to land between these two columns.
- **Total Blocking Time (110–480 ms).** This is React/Next hydration on a 4×-slowed laptop CPU. The pages are
  already small (about 490 DOM elements; client JS is mostly the framework runtime; images 4–7 KB).

Done: CSS is inlined (`experimental.inlineCss`), the hero image is preloaded with `fetchPriority="high"`,
fonts are self-hosted and subset, and analytics loads only after consent.

**Next step:** run PageSpeed Insights on the Vercel deployment. If a page is below 95 there, the remaining
levers are to lazy-load the mobile menu dialog and show fewer products on the home page.

## Deviations from the original plan

- **Appwrite Function wrappers dropped.** All business logic runs in Next.js server actions and route
  handlers (plan option Q1-a). That means one deploy and no function cold starts. The logic sits in services
  under `src/server`, so it can be moved into Functions later.
- **CSV import CLI dropped.** Import and export are in the admin panel (Products → Import CSV), with a dry run.
- **Removed the unused `REVALIDATE_SECRET`.** Admin edits refresh the store directly.
- **Added a production guard.** A Vercel production build fails if `DATA_SOURCE` isn't `appwrite`.

## Still needs you

1. Real business values for every `[placeholder]`: UPI ID, WhatsApp number, email, address, social links, GST, founder.
2. Connect Appwrite (README → Appwrite console checklist), then test admin sign-in, image upload and receipt
   storage on the real backend.
3. Confirm the default policies: ₹99 shipping (free above ₹999), 3–7 day delivery, 7-day exchange, cosmetics
   non-returnable, refunds to the paying UPI ID within 5–7 business days, damage reported within 48 hours.
   Have a lawyer review the privacy policy and terms.
4. Replace the sample products, images, size chart and brand story. Sample reviews are labelled and hidden in production.
5. After deploying: place a real ₹1 order end to end, run PageSpeed Insights and `npm run seo:check -- https://yourdomain`, and complete `SEO-CHECKLIST.md`.
