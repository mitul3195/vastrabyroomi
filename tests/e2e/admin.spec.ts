import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { E2E_ADMIN } from "../../playwright.config";

/** Accessibility (WCAG 2.1 A/AA via axe) on the signed-in admin screens. */
const ADMIN_PAGES = [
  "/admin",
  "/admin/orders",
  "/admin/inquiries",
  "/admin/products",
  "/admin/products/new",
  "/admin/coupons",
  "/admin/coupons/new",
];

async function signIn(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(E2E_ADMIN.email);
  await page.getByLabel("Password", { exact: true }).fill(E2E_ADMIN.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Dashboard/ })).toBeVisible();
}

test.describe("admin", () => {
  test("login shows a helpful error for wrong credentials", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(E2E_ADMIN.email);
    await page.getByLabel("Password", { exact: true }).fill("definitely-wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Incorrect email" })).toBeVisible();
    // The email is kept after the failed attempt (React 19 resets forms after actions).
    await expect(page.getByLabel("Email")).toHaveValue(E2E_ADMIN.email);
    // Show / hide password toggle.
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
  });

  test("signed-in admin pages have no serious accessibility violations", async ({ page }) => {
    await signIn(page);
    for (const path of ADMIN_PAGES) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const serious = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        serious.map(
          (v) =>
            `${path} ${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes
              .slice(0, 3)
              .map((n) => n.target.join(" "))
              .join(" | ")}`,
        ),
      ).toEqual([]);
    }
  });
});
