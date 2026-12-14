import { siteConfig } from "@/config/site";
import { formatINR } from "@/lib/format";

/**
 * Step lists for the how-to guides. Kept as data so the visible steps and the HowTo structured
 * data (Phase 8) always match.
 */
const p = siteConfig.policies;

const onlineOrderSteps = [
  {
    title: "Choose your products",
    text: "Pick a kurti, kurta set, short kurta or cosmetic. Select your size and colour (or shade) and tap Add to cart.",
  },
  {
    title: "Check your cart",
    text: `Review sizes and quantities. Shipping is free on orders of ${formatINR(p.freeShippingThresholdPaise)} or more.`,
  },
  {
    title: "Enter delivery details",
    text: "At checkout, add your name, mobile number, full address, pincode, city and state. Apply a coupon if you have one. No account is needed.",
  },
  {
    title: "Pay with UPI",
    text: "Scan the QR code or tap “Pay with UPI app” to pay the exact total from Google Pay, PhonePe, Paytm, BHIM or your bank's app.",
  },
  {
    title: "Enter your UTR",
    text: "Copy the 12-digit UTR from your UPI app's payment details and enter it on your order page. You can attach a payment screenshot too.",
  },
  {
    title: "Confirm on WhatsApp",
    text: "Tap “I've Paid – Confirm on WhatsApp” and send the pre-filled message with your Order ID and payment details.",
  },
  {
    title: "We verify and ship",
    text: `We verify your payment, send your PDF receipt, and dispatch within ${p.dispatchDays.max} business days. You'll get the tracking number on WhatsApp.`,
  },
];

const onlineUpiPaySteps = [
  {
    title: "Place your order",
    text: "Complete checkout. Your order page shows the exact amount, our UPI ID, a QR code and your Order ID.",
  },
  {
    title: "Open any UPI app",
    text: "On your phone, tap “Pay with UPI app” (or a specific app on Android). On a computer, scan the QR code with your phone's UPI app.",
  },
  {
    title: "Check the payee and amount",
    text: `Make sure the payee is ${siteConfig.payment.upiPayeeName} and the amount matches your order total exactly. Add your Order ID as the note if asked.`,
  },
  {
    title: "Approve with your UPI PIN",
    text: "Enter your UPI PIN in your own app to approve the payment. Never share this PIN with anyone.",
  },
  {
    title: "Copy the UTR",
    text: "Open the completed payment in your app's history and copy the 12-digit UTR / UPI reference number.",
  },
  {
    title: "Confirm your payment",
    text: "Enter the UTR on your order page (optionally attach a screenshot), then send the pre-filled WhatsApp message. We verify and confirm your order.",
  },
];

/** WhatsApp ordering: place the order on the site, then confirm and pay in the chat. */
const whatsappOrderSteps = [
  {
    title: "Choose your products",
    text: "Pick a kurti, kurta set, short kurta or cosmetic. Select your size (S to 6XL) and colour, or shade, and tap Add to cart.",
  },
  {
    title: "Check your cart",
    text: `Review sizes and quantities. Shipping is free on orders of ${formatINR(p.freeShippingThresholdPaise)} or more.`,
  },
  {
    title: "Enter delivery details",
    text: "At checkout, add your name, mobile number, full address, pincode, city and state. Apply a coupon if you have one. No account is needed.",
  },
  {
    title: "Place your order",
    text: "Tap “Place order”. You get an Order ID straight away — nothing is charged at this step.",
  },
  {
    title: "Send it on WhatsApp",
    text: "Tap “Send order on WhatsApp”. Your items, sizes, total and address are already filled in — just press send.",
  },
  {
    title: "Confirm and pay by UPI",
    text: "We confirm availability and your size in the chat and share our UPI details. Pay the order total from any UPI app.",
  },
  {
    title: "We pack and ship",
    text: `Once your payment is received we send your PDF receipt and dispatch within ${p.dispatchDays.max} business days. You'll get the tracking number on WhatsApp.`,
  },
];

const whatsappUpiPaySteps = [
  {
    title: "Send your order on WhatsApp",
    text: "After checkout, tap “Send order on WhatsApp”. We reply to confirm stock, your size and the exact total.",
  },
  {
    title: "Get our UPI details",
    text: `We share our UPI ID or QR code in the chat — only from our official number, +${siteConfig.contact.whatsappNumber}.`,
  },
  {
    title: "Check the payee and amount",
    text: `Make sure the payee is ${siteConfig.payment.upiPayeeName} and the amount matches your confirmed order total. Add your Order ID as the note if asked.`,
  },
  {
    title: "Approve with your UPI PIN",
    text: "Pay from Google Pay, PhonePe, Paytm, BHIM or your bank's app and enter your UPI PIN in your own app. Never share this PIN with anyone.",
  },
  {
    title: "Share the payment proof",
    text: "Send the 12-digit UTR or a payment screenshot in the chat. We confirm your order and send your receipt.",
  },
];

const whatsappMode = siteConfig.ordering.mode === "whatsapp";

/** Steps for /how-to-order (also its HowTo structured data) — follows the ordering mode. */
export const howToOrderSteps = whatsappMode ? whatsappOrderSteps : onlineOrderSteps;
/** Steps for /how-to-pay-with-upi (also its HowTo structured data). */
export const upiPaySteps = whatsappMode ? whatsappUpiPaySteps : onlineUpiPaySteps;

/** Fabric comparison for the fabric guide (specific, quotable facts). */
export const fabrics = [
  {
    name: "Cotton",
    feel: "Soft, breathable, matte",
    season: "Summer, all year",
    bestFor: "Office, daily wear",
    care: "Machine/hand wash cold; dry in shade",
    wrinkle: "Creases easily — iron warm",
  },
  {
    name: "Rayon (viscose)",
    feel: "Smooth, fluid drape, cool",
    season: "Summer, monsoon",
    bestFor: "Office, casual evenings",
    care: "Hand wash cold; don't wring; may shrink in hot water",
    wrinkle: "Moderate — iron low",
  },
  {
    name: "Georgette",
    feel: "Light, flowy, slightly grainy, sheer",
    season: "All year (lined)",
    bestFor: "Festive, parties",
    care: "Dry clean first wash, then gentle hand wash",
    wrinkle: "Resists creasing",
  },
  {
    name: "Chanderi",
    feel: "Light, crisp silk-cotton with sheen",
    season: "Festive season",
    bestFor: "Weddings, pujas, Diwali",
    care: "Dry clean only",
    wrinkle: "Steam on low",
  },
  {
    name: "Khadi",
    feel: "Textured, handspun, gets softer",
    season: "Summer, winter layering",
    bestFor: "Casual, travel",
    care: "Hand wash cold; dry in shade",
    wrinkle: "Creases — part of its charm",
  },
];
