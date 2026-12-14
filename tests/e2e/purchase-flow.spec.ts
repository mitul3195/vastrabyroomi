import { devices, expect, test, type BrowserContext, type Page } from "@playwright/test";
import { E2E_ADMIN } from "../../playwright.config";

/**
 * The full acceptance flow:
 * browse → cart → checkout → place order → send the order on WhatsApp (WhatsApp ordering) →
 * admin marks paid → receipt PDF → WhatsApp receipt link → customer tracks the order.
 */
test.describe.serial("purchase flow", () => {
  const customer = {
    name: "E2E Test Customer",
    phone: "9876500001",
    address: "21 Test Lane, Sample Nagar",
    pincode: "380015",
    city: "Ahmedabad",
    state: "Gujarat",
  };
  const utr = "512300009876";
  let orderId = "";
  // One shared browser session for the customer journey: the order-access cookie set at checkout
  // must carry over to the payment step (Playwright gives each test a fresh context by default).
  let ctx: BrowserContext;
  let page: Page;
  test.beforeAll(async ({ browser }) => {
    ctx = await browser.newContext({ ...devices["Pixel 7"] });
    page = await ctx.newPage();
  });
  test.afterAll(async () => {
    await ctx.close();
  });

  async function stubWhatsApp(p: Page) {
    const urls: string[] = [];
    await p.route("https://wa.me/**", (route) => {
      urls.push(route.request().url());
      return route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<title>wa</title>whatsapp",
      });
    });
    return urls;
  }

  test("browse, add to cart and check out", async () => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page
      .getByRole("link", { name: /^Kurtis/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/shop\/kurtis$/);
    await expect(page.getByRole("heading", { level: 1, name: "Kurtis for Women" })).toBeVisible();

    await page.getByRole("link", { name: "Cotton Printed Straight Kurti" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Cotton Printed Straight Kurti" }),
    ).toBeVisible();

    // Pick the first size that isn't sold out.
    const size = page.locator('input[name="size"]:not([disabled])').first();
    await size.check({ force: true });
    await page.getByRole("button", { name: "Add to cart" }).click();
    await expect(page.getByText("Added to cart.")).toBeVisible();

    await page.goto("/cart");
    await expect(page.getByText("Cotton Printed Straight Kurti")).toBeVisible();
    await expect(page.getByText("Subtotal")).toBeVisible();
    await page.getByRole("link", { name: "Proceed to checkout" }).click();

    await expect(page).toHaveURL(/\/checkout$/);
    await page.getByLabel("Full name").fill(customer.name);
    await page.getByLabel("Mobile number").fill(customer.phone);
    await page.getByLabel(/^Address/).fill(customer.address);
    await page.getByLabel("Pincode").fill(customer.pincode);
    await page.getByLabel("City").fill(customer.city);
    await page.getByLabel("State").selectOption(customer.state);
    await page.getByRole("button", { name: /^Place order/ }).click();

    await expect(page).toHaveURL(/\/order\/VBR-\d{8}-\d{3,}$/);
    orderId = page.url().split("/order/")[1]!;
    await expect(page.getByRole("heading", { level: 1 })).toContainText(orderId);
  });

  test("order page sends the full order on WhatsApp (no online payment step)", async () => {
    const waUrls = await stubWhatsApp(page);
    await page.goto(`/order/${orderId}`);

    await expect(page.getByText("Order received").first()).toBeVisible();
    // WhatsApp ordering: no UPI QR, pay button or UTR form on the site.
    await expect(page.getByRole("img", { name: /UPI QR code/ })).toHaveCount(0);
    await expect(page.getByLabel(/UPI transaction ID/)).toHaveCount(0);

    await page.getByRole("link", { name: "Send order on WhatsApp" }).click();
    await expect.poll(() => waUrls.length).toBeGreaterThan(0);
    await page.waitForURL(/^https:\/\/wa\.me\//);

    const message = decodeURIComponent(waUrls[0]!.split("text=")[1]!);
    expect(waUrls[0]).toContain("https://wa.me/919000000001");
    expect(message).toContain("I'd like to place this order");
    expect(message).toContain(`*Order ID:* ${orderId}`);
    expect(message).toContain(customer.name);
    expect(message).toContain(`+91 ${customer.phone}`);
    expect(message).toContain("Cotton Printed Straight Kurti");
    expect(message).toMatch(/Size \w+/);
    expect(message).toMatch(/\*Total: ₹[\d,]+\*/);
    expect(message).toContain(`${customer.city}, ${customer.state} - ${customer.pincode}`);
    expect(message).not.toMatch(/UTR/);

    // The old online-payment API is closed in WhatsApp mode.
    const res = await page.request.post(`/api/orders/${orderId}/payment`, {
      multipart: { utr },
    });
    expect(res.status()).toBe(404);
  });

  test("another browser must verify the phone number to see the order", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`/order/${orderId}`);
    await expect(page.getByRole("heading", { level: 1, name: "Verify your order" })).toBeVisible();
    await expect(page.getByText(customer.address)).toHaveCount(0);
    await ctx.close();
  });

  test("admin verifies payment, gets the receipt PDF and WhatsApp receipt link", async ({
    page,
  }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.getByLabel("Email").fill(E2E_ADMIN.email);
    await page.getByLabel("Password", { exact: true }).fill(E2E_ADMIN.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();

    await page.goto(`/admin/orders?q=${orderId}`);
    await page.getByRole("link", { name: orderId }).click();
    await expect(page.getByText(/WhatsApp order: confirm availability/)).toBeVisible();

    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Mark payment received" }).click();
    await expect(page.getByText("Order updated.")).toBeVisible();
    await expect(page.getByText("Confirmed & paid").first()).toBeVisible();

    const receipt = await page.request.get(`/api/receipts/${orderId}`);
    expect(receipt.status()).toBe(200);
    expect(receipt.headers()["content-type"]).toBe("application/pdf");
    expect((await receipt.body()).subarray(0, 5).toString()).toBe("%PDF-");

    const send = page.getByRole("link", { name: "Send receipt on WhatsApp" });
    const waHref = (await send.getAttribute("href"))!;
    expect(waHref.startsWith(`https://wa.me/91${customer.phone}?text=`)).toBe(true);
    expect(decodeURIComponent(waHref)).toContain(orderId);
  });

  test("customer tracks the order with Order ID + phone and downloads the receipt", async ({
    browser,
  }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto("/track-order");
    await page.getByRole("textbox", { name: "Order ID" }).fill(orderId.toLowerCase());
    await page.getByLabel("Mobile number used at checkout").fill("9000000000");
    await page.getByRole("button", { name: "Find my order" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "find an order" })).toBeVisible();

    await page.getByLabel("Mobile number used at checkout").fill(`+91 ${customer.phone}`);
    await page.getByRole("button", { name: "Find my order" }).click();
    await expect(page).toHaveURL(new RegExp(`/order/${orderId}$`));
    await expect(
      page.getByRole("heading", { name: "Payment received — thank you!" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Download payment receipt/ })).toBeVisible();
    await ctx.close();
  });
});
