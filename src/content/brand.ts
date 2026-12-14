import { hasPhysicalAddress, isPlaceholder, siteConfig } from "@/config/site";
import { formatINR } from "@/lib/format";

/**
 * Brand facts and editable About-page copy. Anything still "[…]" is NOT published — the page and
 * structured data skip it — so fill these in before launch.
 */
export const aboutContent = {
  /** Your story in your own words (2–4 short paragraphs). */
  story: [
    "[Tell your brand story: how and why Vastra By RooMi started, who is behind it, and what you care about.]",
  ],
  /** Where your products come from (weavers, printers, cosmetics manufacturer, etc.). */
  sourcing: "[Describe where your fabrics and cosmetics are sourced or made.]",
  /** How you check quality before dispatch. */
  quality:
    "[Describe your quality checks, e.g. every piece is inspected and measured before packing.]",
};

export const publish = (text: string) => (isPlaceholder(text) ? null : text);

const p = siteConfig.policies;
/** WhatsApp ordering: order on the site, confirm + pay by UPI in the WhatsApp chat. */
const wa = siteConfig.ordering.mode === "whatsapp";
const city = hasPhysicalAddress()
  ? `${siteConfig.address.city}, ${siteConfig.address.state}`
  : null;
const year = publish(siteConfig.foundingYear);
const founder = publish(siteConfig.founderName);

/** Facts stated identically everywhere (About, press page, llms.txt). */
export const brandFacts: { label: string; value: string }[] = [
  { label: "Brand name", value: siteConfig.name },
  { label: "Tagline", value: siteConfig.tagline },
  {
    label: "What we sell",
    value: "Kurtis, 3-piece kurta sets, short kurtas and cosmetics for Indian skin tones",
  },
  ...(founder ? [{ label: "Founder", value: founder }] : []),
  ...(year ? [{ label: "Founded", value: year }] : []),
  ...(city ? [{ label: "Based in", value: `${city}, India` }] : []),
  { label: "Ships to", value: "All serviceable pincodes in India" },
  {
    label: "Payment",
    value: wa
      ? "UPI (Google Pay, PhonePe, Paytm, BHIM, bank apps) after the order is confirmed on WhatsApp; no cash on delivery"
      : "UPI only (Google Pay, PhonePe, Paytm, BHIM, bank apps); no cash on delivery",
  },
  {
    label: wa ? "How to order" : "Order confirmation",
    value: wa
      ? "Place the order on the website, then send it on WhatsApp to confirm"
      : "On WhatsApp after the UPI payment is verified",
  },
  {
    label: "Dispatch",
    value: `${p.dispatchDays.min}–${p.dispatchDays.max} business days after ${wa ? "payment" : "payment verification"}`,
  },
  {
    label: "Delivery",
    value: `${p.deliveryDays.min}–${p.deliveryDays.max} business days across India`,
  },
  {
    label: "Shipping",
    value: `Free on orders of ${formatINR(p.freeShippingThresholdPaise)}+, otherwise ${formatINR(p.shippingFeePaise)}`,
  },
  {
    label: "Exchanges",
    value: `Size exchange within ${p.returnWindowDays} days of delivery (unworn apparel with tags)`,
  },
  { label: "Sizes", value: "S to 6XL (34–50 inch bust)" },
  ...(siteConfig.legal.gstNumber ? [{ label: "GSTIN", value: siteConfig.legal.gstNumber }] : []),
];

const where = city ? ` based in ${city}` : "";
const since = year ? ` since ${year}` : "";

/** Ready-to-quote descriptions for press, directories and AI answers (≈50 / 100 / 250 words). */
export const brandDescriptions = {
  short: `${siteConfig.name} is an Indian women's ethnic wear and beauty brand${where}. It sells kurtis, 3-piece kurta sets, short kurtas and cosmetics chosen for Indian skin tones online, with sizes from S to 6XL. ${wa ? "Customers place their order online, confirm it on WhatsApp and pay by UPI" : "Customers pay by UPI and confirm their order on WhatsApp"}, and orders ship across India.`,
  medium: `${siteConfig.name} ("${siteConfig.tagline}") is an Indian online brand for women's ethnic wear and beauty${where}${since}. The collection covers everyday and office kurtis in cotton and rayon, festive 3-piece kurta sets with pants or palazzos and dupattas, hip-length short kurtas designed to pair with jeans, and cosmetics — matte lipsticks, kajal and foundations named by undertone for Indian skin. There is no account or card checkout: ${wa ? "customers place their order on the website, send it on WhatsApp, and pay by UPI once the team confirms availability and size" : "customers pay the exact amount by UPI, share the UTR, and confirm on WhatsApp"}. Orders are dispatched within ${p.dispatchDays.max} business days of payment and delivered in ${p.deliveryDays.min}–${p.deliveryDays.max} business days.`,
  long: `${siteConfig.name} is an Indian women's fashion and beauty brand${where}${since}, built around the idea of "${siteConfig.tagline}". It sells online to customers across India and focuses on four categories. Kurtis cover everyday, office and festive wear in breathable cotton, fluid rayon and georgette, in straight, A-line and Anarkali cuts. 3-piece kurta sets combine a kurta, matching pants or palazzos and a dupatta into a ready-to-wear outfit for work, family functions and festivals such as Diwali and Navratri. Short kurtas are hip-length Indo-western tops made to pair with jeans, trousers and skirts. The cosmetics range includes long-wear matte liquid lipsticks, smudge-proof kajal and liquid foundations whose shade names carry the undertone (W for warm, N for neutral, C for cool) to make matching Indian skin tones easier; every cosmetic lists full ingredients and patch-test advice.

Shopping is deliberately simple. There is no customer account and no card form: shoppers add items to the cart, enter delivery details, ${wa ? "place the order and send it to the team on WhatsApp with one tap. The team confirms stock and size in the chat, shares UPI details for payment," : "pay the exact amount through any UPI app using the QR code or UPI ID shown, enter the 12-digit UTR, and confirm the order on WhatsApp. The team verifies each payment,"} issues a PDF receipt and shares tracking details on WhatsApp. Apparel comes in sizes S to 6XL, shipping is free above ${formatINR(p.freeShippingThresholdPaise)}, and unworn apparel can be exchanged for size within ${p.returnWindowDays} days of delivery.`,
};
