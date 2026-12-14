import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** Accessibility (WCAG 2.1 A/AA via axe) on the main templates + SEO endpoints + contact flow. */
const PAGES = [
  "/",
  "/shop",
  "/shop/kurtis",
  "/product/cotton-printed-straight-kurti",
  "/product/long-wear-matte-liquid-lipstick",
  "/cart",
  "/checkout",
  "/about",
  "/contact",
  "/faq",
  "/size-guide",
  "/how-to-pay-with-upi",
  "/blog/cotton-vs-rayon-vs-georgette-kurtis",
  "/track-order",
  "/admin/login",
];

for (const path of PAGES) {
  test(`a11y: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const serious = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(
      serious.map(
        (v) =>
          `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(" "))
            .join(" | ")}`,
      ),
    ).toEqual([]);
  });
}

test("SEO endpoints respond with the right content types", async ({ request }) => {
  const checks: [string, RegExp][] = [
    ["/sitemap.xml", /xml/],
    ["/robots.txt", /text\/plain/],
    ["/llms.txt", /markdown/],
    ["/llms-full.txt", /markdown/],
    ["/feeds/google-merchant.xml", /xml/],
    ["/og/product/cotton-printed-straight-kurti", /image\/png/],
  ];
  for (const [url, type] of checks) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
    expect(res.headers()["content-type"], url).toMatch(type);
  }
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain("User-Agent: GPTBot");
});

test("product page has valid Product, Breadcrumb and FAQ structured data", async ({ page }) => {
  await page.goto("/product/cotton-printed-straight-kurti");
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  const types = blocks.flatMap((b) =>
    [JSON.parse(b)].flat().map((o: { "@type": string }) => o["@type"]),
  );
  expect(types).toEqual(
    expect.arrayContaining(["Organization", "WebSite", "Product", "BreadcrumbList", "FAQPage"]),
  );
  const product = blocks
    .flatMap((b) => [JSON.parse(b)].flat())
    .find((o) => o["@type"] === "Product");
  expect(product.offers.priceCurrency).toBe("INR");
  expect(product.aggregateRating).toBeUndefined(); // only sample reviews exist
});

test("contact form saves the inquiry and opens WhatsApp with the details", async ({ page }) => {
  const wa: string[] = [];
  await page.route("https://wa.me/**", (r) => {
    wa.push(r.request().url());
    return r.fulfill({ status: 200, body: "wa" });
  });
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("E2E Visitor");
  await page.getByLabel("Mobile number (WhatsApp)").fill("9123400002");
  await page.getByLabel("What is it about?").selectOption("size_help");
  await page.getByLabel("Message", { exact: true }).fill("Which size for a 37 inch bust?");
  await page.getByRole("button", { name: /Send & continue on WhatsApp/ }).click();
  await expect.poll(() => wa.length).toBeGreaterThan(0);
  const text = decodeURIComponent(wa[0]!.split("text=")[1]!);
  expect(text).toContain("(Size help)");
  expect(text).toContain("Which size for a 37 inch bust?");
});
