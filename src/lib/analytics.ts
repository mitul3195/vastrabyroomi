/**
 * Consent-aware GA4 events. `track()` is a no-op until the visitor accepts analytics cookies
 * (gtag is only loaded after consent) or when NEXT_PUBLIC_GA4_ID is not set.
 * Dependency-free so it can be used in any client component.
 */
export type AnalyticsEvent =
  | "view_item"
  | "add_to_cart"
  | "begin_checkout"
  | "upi_payment_initiated"
  | "payment_confirmed"
  | "whatsapp_confirm_click"
  | "contact_whatsapp_click";

type Gtag = (command: "event" | "config" | "consent" | "js", ...args: unknown[]) => void;
declare global {
  interface Window {
    gtag?: Gtag;
    dataLayer?: unknown[];
  }
}

/** Only a well-formed measurement ID is used (it is interpolated into an inline script). */
const RAW_GA4_ID = process.env.NEXT_PUBLIC_GA4_ID || "";
export const GA4_ID = /^G-[A-Z0-9]{4,20}$/.test(RAW_GA4_ID) ? RAW_GA4_ID : "";

export function track(event: AnalyticsEvent, params: Record<string, unknown> = {}): void {
  if (typeof window === "undefined" || !window.gtag) return;
  window.gtag("event", event, { currency: "INR", ...params });
}

/** GA4 ecommerce item from a product (prices in rupees). */
export function gaItem(p: {
  id: string;
  name: string;
  category: string;
  pricePaise: number;
  variant?: string;
  qty?: number;
}) {
  return {
    item_id: p.id,
    item_name: p.name,
    item_category: p.category,
    item_variant: p.variant,
    price: p.pricePaise / 100,
    quantity: p.qty ?? 1,
  };
}

// ---------- consent ----------
const KEY = "vbr-consent-v1";
export type Consent = "granted" | "denied";

export function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

export function writeConsent(v: Consent): void {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    // storage unavailable: choice applies to this page view only
  }
  window.dispatchEvent(new Event("vbr-consent"));
}
