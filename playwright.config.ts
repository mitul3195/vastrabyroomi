import { defineConfig, devices } from "@playwright/test";

/**
 * E2E tests run against a PRODUCTION build in memory mode (seed data, no Appwrite needed).
 * All values below are TEST-ONLY fixtures for this local server — never real credentials.
 */
const PORT = 3200;
export const E2E_ADMIN = { email: "e2e-admin@example.test", password: "e2e-only-password-123" };

const env = {
  DATA_SOURCE: "memory",
  NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
  NEXT_PUBLIC_UPI_ID: "vastra.e2e@okaxis",
  NEXT_PUBLIC_WHATSAPP_NUMBER: "919000000001",
  ORDER_ACCESS_SECRET: "e2e-order-access-secret-0123456789abcdefghij",
  PHONE_HASH_SALT: "e2e-phone-hash-salt-0123456789",
  ADMIN_DEV_EMAIL: E2E_ADMIN.email,
  ADMIN_DEV_PASSWORD: E2E_ADMIN.password,
  NEXT_TELEMETRY_DISABLED: "1",
};

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1, // one server process holds the in-memory store; flows depend on order
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "mobile-chrome", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env,
  },
});
