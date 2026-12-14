"use client";

import { useEffect } from "react";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js";

/**
 * Optional Cloudflare Turnstile widget. Renders nothing unless NEXT_PUBLIC_TURNSTILE_SITE_KEY is
 * set. The widget injects a hidden `cf-turnstile-response` input into the surrounding form.
 */
export function Turnstile() {
  useEffect(() => {
    if (!SITE_KEY || document.querySelector(`script[src="${SRC}"]`)) return;
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.defer = true;
    document.head.appendChild(s);
  }, []);
  if (!SITE_KEY) return null;
  return (
    <div className="cf-turnstile" data-sitekey={SITE_KEY} data-theme="light" data-size="flexible" />
  );
}

export function readTurnstileToken(form: HTMLFormElement | null): string | undefined {
  const el = form?.querySelector<HTMLInputElement>('input[name="cf-turnstile-response"]');
  return el?.value || undefined;
}
