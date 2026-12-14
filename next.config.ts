import type { NextConfig } from "next";
import createMDX from "@next/mdx";
import createNextIntlPlugin from "next-intl/plugin";
import { securityHeaders } from "./src/config/security-headers";

const isDev = process.env.NODE_ENV !== "production";
const https = !isDev && (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https://");
const appwriteEndpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || process.env.APPWRITE_ENDPOINT;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // A stray package-lock.json in the user's home dir would otherwise be picked as the workspace root.
  turbopack: { root: process.cwd() },
  // Dev server only: Next blocks its scripts for any host but `localhost`, which leaves the page
  // non-interactive (no colour/size/cart). Allow 127.0.0.1 and home-network IPs (phone testing).
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*", "10.*.*.*"],
  // PDF receipts: keep react-pdf out of the bundle and ship the embedded font files with the
  // serverless functions that generate receipts.
  serverExternalPackages: ["@react-pdf/renderer"],
  outputFileTracingIncludes: {
    // Fonts + logo read from disk by PDF receipts and OG image routes.
    "/**": [
      "./node_modules/@fontsource/poppins/files/poppins-{latin,devanagari}-{400,600}-normal.woff",
      "./node_modules/@fontsource/playfair-display/files/playfair-display-latin-700-normal.woff",
      "./src/assets/logo-receipt.png",
    ],
  },
  experimental: {
    // Tailwind's CSS is small (~12 KB gzipped); inlining it removes the render-blocking stylesheet
    // request, which matters most for first-time mobile visitors (Lighthouse LCP).
    inlineCss: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 414, 640, 768, 1024, 1280, 1600],
    imageSizes: [64, 96, 128, 200, 256, 384],
    remotePatterns: appwriteEndpoint
      ? [
          {
            protocol: "https",
            hostname: new URL(appwriteEndpoint).hostname,
            pathname: "/v1/storage/**",
          },
        ]
      : [],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders({ isDev, https, appwriteEndpoint }) }];
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
// MDX is used only for blog article bodies (imported as components from content/blog/*.mdx).
const withMDX = createMDX({ options: { remarkPlugins: ["remark-gfm"] } });
export default withNextIntl(withMDX(nextConfig));
