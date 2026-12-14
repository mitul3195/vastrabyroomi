/**
 * Security headers applied to every response from next.config.ts.
 *
 * CSP note: a per-request nonce would force every page to render dynamically and disable ISR /
 * static generation, which conflicts with the performance goals. We therefore use a static CSP:
 * scripts are restricted to our own origin + named third parties, with 'unsafe-inline' needed for
 * Next.js' inline bootstrap scripts. All other directives are strict.
 */
export function buildContentSecurityPolicy({
  isDev,
  https,
  appwriteEndpoint,
}: {
  isDev: boolean;
  /** true when the site is served over HTTPS (enables upgrade-insecure-requests + HSTS). */
  https: boolean;
  appwriteEndpoint?: string;
}): string {
  const appwriteOrigin = appwriteEndpoint ? new URL(appwriteEndpoint).origin : "";
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
      "https://www.googletagmanager.com",
      "https://challenges.cloudflare.com",
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", appwriteOrigin, "https://www.googletagmanager.com"],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      appwriteOrigin,
      "https://*.google-analytics.com",
      "https://*.analytics.google.com",
      "https://www.googletagmanager.com",
      "https://*.ingest.sentry.io",
      "https://*.ingest.de.sentry.io",
      ...(isDev ? ["ws:"] : []),
    ],
    "frame-src": ["https://challenges.cloudflare.com", "https://www.google.com"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "manifest-src": ["'self'"],
    "worker-src": ["'self'", "blob:"],
  };
  const policy = Object.entries(directives)
    .map(([k, v]) => `${k} ${v.filter(Boolean).join(" ")}`)
    .join("; ");
  return https ? `${policy}; upgrade-insecure-requests` : policy;
}

export function securityHeaders(opts: {
  isDev: boolean;
  https: boolean;
  appwriteEndpoint?: string;
}) {
  const headers = [
    { key: "Content-Security-Policy", value: buildContentSecurityPolicy(opts) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
  if (opts.https) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }
  return headers;
}
