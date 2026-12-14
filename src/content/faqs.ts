import { siteConfig } from "@/config/site";
import { formatINR } from "@/lib/format";
import type { FaqItem } from "@/lib/schemas/common";

const p = siteConfig.policies;
const freeAbove = formatINR(p.freeShippingThresholdPaise);
const fee = formatINR(p.shippingFeePaise);
/** WhatsApp ordering (no online payment step) — answers below follow the ordering mode. */
const wa = siteConfig.ordering.mode === "whatsapp";

/**
 * Store-wide FAQs (answer-first, 40–60 words). Used on Home, /faq and checkout help, and as the
 * exact source for FAQPage structured data — visible text and schema must always match.
 */
export const storeFaqs = {
  upiPayment: wa
    ? {
        question: "How do I order and pay on Vastra By RooMi?",
        answer: `Add your kurtis, kurta sets or cosmetics to the cart, enter your delivery details and place your order. Then tap "Send order on WhatsApp" — your items and address are filled in. We confirm availability and share our UPI details in the chat, and you pay with any UPI app.`,
      }
    : {
        question: "How does UPI payment work on Vastra By RooMi?",
        answer: `After you enter your delivery details, we show your order total with a UPI QR code and a "Pay with UPI app" button. Pay from any UPI app such as Google Pay, PhonePe, Paytm or BHIM, then enter the 12-digit UTR number from your payment receipt and confirm your order on WhatsApp.`,
      },
  whatsappConfirm: wa
    ? {
        question: "Why do I send my order on WhatsApp?",
        answer:
          "WhatsApp lets us talk to you directly: we confirm stock and your size (S to 6XL), answer questions about fabric or shades, and share payment details. Your order is confirmed once you pay by UPI in the chat, and we send your receipt and tracking updates there too.",
      }
    : {
        question: "Why do I confirm my order on WhatsApp?",
        answer:
          "WhatsApp lets us verify your UPI payment quickly and talk to you directly about sizing, delivery or changes. After you submit your UTR, tap the WhatsApp button and send the pre-filled message. Your order is confirmed once our team verifies the payment, usually within a few business hours.",
      },
  cod: {
    question: "Do you offer Cash on Delivery (COD)?",
    answer: wa
      ? "Not at the moment. After we confirm your order on WhatsApp, you pay by UPI — Google Pay, PhonePe, Paytm, BHIM or your bank's app all work. We ship once the payment is received, which keeps prices lower and avoids returned COD parcels."
      : "Not at the moment. We accept UPI payments only, which keeps prices lower and lets us confirm orders faster. UPI works with every major app — Google Pay, PhonePe, Paytm, BHIM and your bank's app — and your payment is verified by our team before we ship.",
  },
  delivery: {
    question: "How long does delivery take?",
    answer: `Orders are dispatched within ${p.dispatchDays.min}–${p.dispatchDays.max} business days after ${wa ? "payment is received" : "payment is verified"}, and usually reach you in ${p.deliveryDays.min}–${p.deliveryDays.max} business days across India. Remote pincodes may take a little longer. You'll receive the courier tracking number on WhatsApp when your order ships.`,
  },
  shippingCost: {
    question: "How much is shipping?",
    answer: `Shipping is free on orders of ${freeAbove} or more (after any coupon discount). Orders below ${freeAbove} have a flat shipping charge of ${fee} anywhere in India. The exact shipping amount is always shown in your order summary before you ${wa ? "place your order" : "pay"}.`,
  },
  returns: {
    question: "What is your return and exchange policy?",
    answer: `${p.returnSummary} To request an exchange, message us on WhatsApp with your Order ID within ${p.returnWindowDays} days of delivery, and we'll guide you through the pickup or drop-off.`,
  },
  sizing: {
    question: "How do I choose the right kurti size?",
    answer:
      "Measure your bust at the fullest point and compare it with our size chart. Our sizes run from S (34-inch bust) to 6XL (50-inch bust) and include 2–3 inches of ease. If you're between sizes, pick the larger one, or message us on WhatsApp for personal size help.",
  },
  tracking: {
    question: "How can I track my order?",
    answer:
      "Go to the Track Order page and enter your Order ID (it looks like VBR-20261129-001) and the mobile number you used at checkout. You'll see the latest status — order received, confirmed and paid, packed, shipped with tracking number, or delivered. You can also ask us on WhatsApp.",
  },
  fabricCare: {
    question: "How should I wash cotton and rayon kurtis?",
    answer:
      "Wash cotton and rayon kurtis in cold water with a mild detergent, by hand or on a gentle cycle, with similar colours. Dry them inside out in shade to protect prints and prevent fading, and iron on the reverse. Georgette and silk pieces are best dry-cleaned.",
  },
  shadeMatch: {
    question: "How do I find my foundation shade for Indian skin?",
    answer:
      "Swatch two close shades on your jawline and check them in daylight — the one that disappears into your skin is your match. Then check your undertone: greenish wrist veins usually mean warm, bluish mean cool, and a mix means neutral. Our shade names start with W, N or C to make this easier.",
  },
  patchTest: {
    question: "Should I patch test cosmetics before use?",
    answer:
      "Yes, especially if you have sensitive skin or allergies. Apply a small amount behind your ear or on your inner arm and wait 24 hours. If you notice redness, itching or swelling, don't use the product. Always check the ingredient list for anything you're allergic to.",
  },
} satisfies Record<string, FaqItem>;

export const homeFaqs: FaqItem[] = [
  storeFaqs.upiPayment,
  storeFaqs.whatsappConfirm,
  storeFaqs.cod,
  storeFaqs.delivery,
  storeFaqs.returns,
  storeFaqs.sizing,
];

export const checkoutFaqs: FaqItem[] = [
  storeFaqs.upiPayment,
  storeFaqs.whatsappConfirm,
  storeFaqs.shippingCost,
  storeFaqs.cod,
];

/** Extra Q&As used on /faq and the UPI guide. */
export const moreFaqs = {
  utr: {
    question: "What is a UTR number and where do I find it?",
    answer: `A UTR (Unique Transaction Reference) is the 12-digit number your bank gives every UPI payment. Open the payment in your UPI app's history — it's shown as UTR, UPI Ref No. or Transaction ID. ${wa ? "Send it to us in the WhatsApp chat (or a screenshot) so we can match your payment quickly." : "Enter it on your order page so we can match your payment."}`,
  },
  upiSafe: {
    question: "Is it safe to pay by UPI?",
    answer: wa
      ? `Yes. UPI payments are authorised in your own banking app with your UPI PIN, so we never see your bank or card details. Pay only the order total we confirm, only to the UPI ID we share from our official WhatsApp number (+${siteConfig.contact.whatsappNumber}), and never share your UPI PIN or an OTP.`
      : "Yes. UPI payments are authorised in your own banking app with your UPI PIN, so we never see your bank or card details. Only pay the exact amount shown on your order page to the UPI ID displayed there, and never share your UPI PIN or an OTP with anyone.",
  },
  receipt: {
    question: "Will I get a receipt?",
    answer:
      "Yes. Once we verify your payment we create a PDF payment receipt with your Order ID, items, amount paid and UTR. Download it from your order page or open the link we send you on WhatsApp.",
  },
} satisfies Record<string, FaqItem>;

/** Grouped for the /faq page (each group renders as its own section). */
export const faqGroups: { id: string; title: string; faqs: FaqItem[] }[] = [
  {
    id: "ordering",
    title: "Ordering & payment",
    faqs: [
      storeFaqs.upiPayment,
      moreFaqs.upiSafe,
      moreFaqs.utr,
      storeFaqs.whatsappConfirm,
      storeFaqs.cod,
      moreFaqs.receipt,
    ],
  },
  {
    id: "delivery",
    title: "Delivery & tracking",
    faqs: [storeFaqs.delivery, storeFaqs.shippingCost, storeFaqs.tracking],
  },
  { id: "returns", title: "Returns & exchanges", faqs: [storeFaqs.returns] },
  { id: "sizing", title: "Sizing & fabric care", faqs: [storeFaqs.sizing, storeFaqs.fabricCare] },
  { id: "cosmetics", title: "Cosmetics", faqs: [storeFaqs.shadeMatch, storeFaqs.patchTest] },
];
