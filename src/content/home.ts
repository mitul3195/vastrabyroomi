import { siteConfig } from "@/config/site";

/** Home page copy. Edit the offer and banners here (or move to the admin panel later). */
export const homeContent = {
  hero: {
    /** Keyword line above the headline (SEO: says exactly what we sell). */
    eyebrow: "Kurtis · Kurta Sets · Short Kurtas · Cosmetics",
    /** The page's only H1 — the catchy brand line. */
    headline: "Grace in Every Thread, Glow in Every Shade",
    text: "Comfortable everyday kurtis, festive 3-piece kurta sets, easy short kurtas and makeup shades made for Indian skin tones — delivered to your door across India.",
    primaryCta: { href: "/shop", label: "Shop the collection" },
    secondaryCta: { href: "/shop/kurta-sets", label: "Festive kurta sets" },
  },
  /** Small promo pill in the hero. Set to null to hide. */
  promo: {
    label: "New here?",
    text: "Use code WELCOME10 for 10% off orders above ₹999",
  } as { label: string; text: string } | null,
  /** Two promo banners between the product rows. */
  banners: [
    {
      eyebrow: "Ethnic wear",
      title: "Festive kurta sets",
      text: "Kurta, bottom and dupatta — complete, coordinated outfits for festivals, functions and family occasions.",
      cta: { href: "/shop/kurta-sets", label: "Shop kurta sets" },
      tone: "primary" as const,
    },
    {
      eyebrow: "Beauty",
      title: "Shades for Indian skin",
      text: "Matte lipsticks, smudge-proof kajal and foundations with undertone-named shades for easy matching.",
      cta: { href: "/shop/cosmetics", label: "Shop cosmetics" },
      tone: "gold" as const,
    },
  ],
  howItWorks:
    siteConfig.ordering.mode === "whatsapp"
      ? [
          {
            title: "Choose",
            text: "Pick your kurti, kurta set or makeup, your size (S to 6XL) or shade, and add it to your cart.",
          },
          {
            title: "Place your order",
            text: "Enter your delivery details and place the order — nothing is charged at this step.",
          },
          {
            title: "Send on WhatsApp",
            text: "One tap sends us your order. We confirm stock and size, then share our UPI details.",
          },
          {
            title: "Pay & receive",
            text: "Pay by any UPI app. We pack, ship and share tracking until it reaches your door.",
          },
        ]
      : [
          {
            title: "Choose",
            text: "Pick your kurti, kurta set or makeup, your size or shade, and add it to your cart.",
          },
          {
            title: "Pay by UPI",
            text: "Pay the exact amount securely with Google Pay, PhonePe, Paytm or any UPI app.",
          },
          {
            title: "Get confirmation",
            text: "Your order is confirmed with a PDF receipt, and we keep you updated on WhatsApp.",
          },
          {
            title: "Delivered",
            text: "We pack your order with care, ship it and share tracking until it reaches you.",
          },
        ],
};
