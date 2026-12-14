/**
 * Single source of truth for brand, NAP (name/address/phone), payment and policy facts.
 * Used by UI, metadata, JSON-LD, llms.txt, feeds and receipts.
 *
 * Every value here is PUBLIC (it is shown to customers), so it is read from NEXT_PUBLIC_* env
 * variables and is safe in the browser bundle. Secrets live in src/server/env.ts only.
 *
 * Placeholders are written as "[...]" and detected by `isPlaceholder()`, so templates can omit
 * structured data (e.g. LocalBusiness) until real values are supplied.
 */

const PLACEHOLDER_RE = /^\[.*\]$/;

export function isPlaceholder(value: string | undefined | null): boolean {
  return !value || PLACEHOLDER_RE.test(value.trim());
}

function env(value: string | undefined, fallback: string): string {
  const v = value?.trim();
  return v ? v : fallback;
}

/** Whole rupees from env → paise. Falls back when unset or not a non-negative integer. */
function rupeesToPaise(value: string | undefined, fallbackRupees: number): number {
  const v = value?.trim();
  const n = v && /^\d+$/.test(v) ? Number(v) : fallbackRupees;
  return n * 100;
}

function optional(value: string | undefined): string | undefined {
  const v = value?.trim();
  return v && !isPlaceholder(v) ? v : undefined;
}

// NOTE: NEXT_PUBLIC_* must be referenced literally so Next.js can inline them at build time.
export const siteConfig = {
  name: env(process.env.NEXT_PUBLIC_BRAND_NAME, "Vastra By RooMi"),
  shortName: "RooMi",
  tagline: "Elegance in Every Thread",
  description:
    "Vastra By RooMi is an Indian women's ethnic wear and beauty brand selling kurtis, 3-piece kurta sets, short kurtas and cosmetics online, with simple UPI payment and order confirmation on WhatsApp.",
  url: env(process.env.NEXT_PUBLIC_SITE_URL, "http://localhost:3000").replace(/\/+$/, ""),
  locale: "en-IN",
  currency: "INR",
  foundingYear: env(process.env.NEXT_PUBLIC_FOUNDING_YEAR, "[founding-year]"),
  founderName: env(process.env.NEXT_PUBLIC_FOUNDER_NAME, "[founder-name]"),

  /**
   * How customers order.
   *  - "whatsapp" (default): checkout saves the order, then the customer sends it to us on
   *    WhatsApp; we confirm availability and share UPI details in the chat. No online payment UI.
   *  - "online": the UPI QR / UTR flow (+ PhonePe gateway when configured) on the order page.
   */
  ordering: {
    mode: (process.env.NEXT_PUBLIC_ORDER_MODE === "online" ? "online" : "whatsapp") as
      | "online"
      | "whatsapp",
  },

  payment: {
    upiId: env(process.env.NEXT_PUBLIC_UPI_ID, "[yourupi@bank]"),
    upiPayeeName: env(process.env.NEXT_PUBLIC_UPI_PAYEE_NAME, "Vastra By RooMi"),
  },

  contact: {
    /** Digits only, with country code, e.g. 919876543210 (used for wa.me links). */
    whatsappNumber: env(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER, "[91XXXXXXXXXX]"),
    email: env(process.env.NEXT_PUBLIC_CONTACT_EMAIL, "[email]"),
    businessHours: env(process.env.NEXT_PUBLIC_BUSINESS_HOURS, "Mon–Sat 10 AM–8 PM"),
    /** schema.org openingHours spec, e.g. "Mo-Sa 10:00-20:00". */
    openingHoursSpec: env(process.env.NEXT_PUBLIC_OPENING_HOURS_SPEC, "Mo-Sa 10:00-20:00"),
    languages: ["English", "Hindi", "Gujarati"],
  },

  address: {
    street: env(process.env.NEXT_PUBLIC_ADDRESS, "[address]"),
    city: env(process.env.NEXT_PUBLIC_CITY, "[city]"),
    state: env(process.env.NEXT_PUBLIC_STATE, "[state]"),
    postalCode: env(process.env.NEXT_PUBLIC_POSTAL_CODE, "[pincode]"),
    country: "IN",
    latitude: optional(process.env.NEXT_PUBLIC_GEO_LAT),
    longitude: optional(process.env.NEXT_PUBLIC_GEO_LNG),
    mapEmbedUrl: optional(process.env.NEXT_PUBLIC_MAP_EMBED_URL),
    /** Google Maps share link for "Get directions" (e.g. https://maps.app.goo.gl/…). */
    mapUrl: optional(process.env.NEXT_PUBLIC_MAP_URL),
  },

  social: {
    instagram: env(process.env.NEXT_PUBLIC_INSTAGRAM_URL, "[instagram-url]"),
    facebook: env(process.env.NEXT_PUBLIC_FACEBOOK_URL, "[facebook-url]"),
  },

  legal: {
    gstNumber: optional(process.env.NEXT_PUBLIC_GST_NUMBER),
  },

  /** Policy facts — quoted in FAQs, schema (shippingDetails / return policy) and llms.txt. */
  policies: {
    /** NEXT_PUBLIC_SHIPPING_FEE_RUPEES overrides (e.g. 0 for local process testing). Default ₹99. */
    shippingFeePaise: rupeesToPaise(process.env.NEXT_PUBLIC_SHIPPING_FEE_RUPEES, 99),
    freeShippingThresholdPaise: 999_00,
    dispatchDays: { min: 1, max: 2 },
    deliveryDays: { min: 3, max: 7 },
    returnWindowDays: 7,
    returnSummary:
      "Size exchange within 7 days of delivery for unworn apparel with tags. Opened cosmetics cannot be returned for hygiene reasons.",
    codAvailable: false,
    priceRange: "₹₹",
  },
} as const;

export type SiteConfig = typeof siteConfig;

/** Social profile URLs that are real (non-placeholder) — used for schema sameAs and the footer. */
export function socialProfiles(): string[] {
  const urls: string[] = [siteConfig.social.instagram, siteConfig.social.facebook];
  if (!isPlaceholder(siteConfig.contact.whatsappNumber)) {
    urls.push(`https://wa.me/${siteConfig.contact.whatsappNumber}`);
  }
  // Google Maps / Business Profile listing — a strong "same entity" signal for search and AI engines.
  if (siteConfig.address.mapUrl) urls.push(siteConfig.address.mapUrl);
  return urls.filter((u) => !isPlaceholder(u));
}

/** True when enough NAP data exists to publish LocalBusiness/Store structured data. */
export function hasPhysicalAddress(): boolean {
  const a = siteConfig.address;
  return ![a.street, a.city, a.state, a.postalCode].some(isPlaceholder);
}

export function absoluteUrl(path = "/"): string {
  return `${siteConfig.url}${path.startsWith("/") ? path : `/${path}`}`;
}

export const categories = [
  {
    slug: "kurtis",
    name: "Kurtis",
    shortDescription: "Everyday and office-wear kurtis in cotton, rayon and georgette.",
  },
  {
    slug: "kurta-sets",
    name: "3-Piece Kurta Sets",
    shortDescription: "Kurta, bottom and dupatta sets for festive and occasion wear.",
  },
  {
    slug: "short-kurtas",
    name: "Short Kurtas",
    shortDescription: "Short kurtas and tunics that pair with jeans and palazzos.",
  },
  {
    slug: "cosmetics",
    name: "Cosmetics",
    shortDescription: "Lipsticks, kajal and foundation shades made for Indian skin tones.",
  },
] as const;

export type CategorySlug = (typeof categories)[number]["slug"];

/** True when orders are placed via WhatsApp (no online payment step). */
export const isWhatsAppOrdering = (): boolean => siteConfig.ordering.mode === "whatsapp";
