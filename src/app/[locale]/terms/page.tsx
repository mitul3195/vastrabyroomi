import type { Metadata } from "next";
import { alternatesFor } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { ContentHeader, CONTENT_UPDATED } from "@/components/content/blocks";
import { Link } from "@/i18n/navigation";
import { hasPhysicalAddress, isWhatsAppOrdering, siteConfig } from "@/config/site";

const wa = isWhatsAppOrdering();

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "Terms for ordering from Vastra By RooMi: UPI payment and verification, order confirmation, pricing, shipping, exchanges, cosmetics use and liability.",
  alternates: alternatesFor("/terms"),
};

export default async function TermsPage({ params }: PageProps<"/[locale]/terms">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const s = "mt-3 leading-relaxed text-muted-foreground";
  const h = "mt-10 text-2xl font-semibold";
  const jurisdiction = hasPhysicalAddress() ? siteConfig.address.city : null;

  return (
    <div className="container-page py-8 md:py-12">
      <ContentHeader
        title="Terms & conditions"
        lede={`By placing an order with ${siteConfig.name} you agree to these terms. In short: ${wa ? "place your order on the website and send it to us on WhatsApp, pay by UPI once we confirm it" : "pay the exact amount by UPI, your order is confirmed once we verify the payment"}, and we ship across India.`}
        crumbs={[
          { name: "Home", href: "/" },
          { name: "Terms", href: "/terms" },
        ]}
        updated={CONTENT_UPDATED}
      />
      <article className="mt-8 max-w-3xl">
        <h2 className={h}>1. Orders and confirmation</h2>
        <p className={s}>
          Placing an order creates an order request with an Order ID.{" "}
          {wa
            ? "Send the order to us on WhatsApp; we confirm availability and size in the chat. Your order is "
            : "Your order is "}
          <strong>confirmed only after we receive and verify your UPI payment</strong>. We may
          decline or cancel an order — for example if an item is out of stock, a price was shown in
          error, or a payment cannot be verified — and will refund any amount received.
        </p>

        <h2 className={h}>2. Prices and payment</h2>
        <p className={s}>
          Prices are in Indian Rupees and include applicable taxes. Shipping charges, if any, are
          shown before you {wa ? "place your order" : "pay"}. Payment is by UPI only: please pay the
          exact order total{" "}
          {wa
            ? `to the UPI ID or QR code we send you from our official WhatsApp number (+${siteConfig.contact.whatsappNumber}) and share the UTR or a screenshot in the chat.`
            : "to the UPI ID or QR code shown on your order page and share the UTR."}{" "}
          Payments to any other account are not accepted. Coupons have their own conditions (minimum
          order, expiry, usage limits) and one coupon can be used per order.
        </p>

        <h2 className={h}>3. Product information</h2>
        <p className={s}>
          We describe fabrics, measurements and ingredients as accurately as we can. Colours may
          look slightly different on screen, and handcrafted prints or dyes can vary a little from
          piece to piece — this is not a defect.
        </p>

        <h2 className={h}>4. Cosmetics</h2>
        <p className={s}>
          Read the ingredient list before use and do a patch test if you have sensitive skin or
          allergies. Stop using a product if irritation occurs. Opened cosmetics cannot be returned
          for hygiene reasons.
        </p>

        <h2 className={h}>5. Shipping, exchanges and refunds</h2>
        <p className={s}>
          Delivery times, exchange eligibility and refunds are explained in our{" "}
          <Link href="/shipping-returns" className="text-primary underline">
            shipping &amp; returns policy
          </Link>
          , which forms part of these terms.
        </p>

        <h2 className={h}>6. Your responsibilities</h2>
        <p className={s}>
          Please give a correct delivery address and reachable mobile number. Don&apos;t submit
          false payment details or misuse the website (for example, automated scraping, attempts to
          bypass security or submitting spam).
        </p>

        <h2 className={h}>7. Liability</h2>
        <p className={s}>
          To the extent permitted by law, our total liability for any order is limited to the amount
          you paid for it. Nothing in these terms limits your rights under the Consumer Protection
          Act, 2019.
        </p>

        <h2 className={h}>8. Privacy</h2>
        <p className={s}>
          We handle personal data as described in our{" "}
          <Link href="/privacy-policy" className="text-primary underline">
            privacy policy
          </Link>
          .
        </p>

        <h2 className={h}>9. Governing law</h2>
        <p className={s}>
          These terms are governed by the laws of India
          {jurisdiction ? `, and courts at ${jurisdiction} have jurisdiction` : ""}. For any
          complaint, please contact us first — we&apos;re happy to help.
        </p>
      </article>
    </div>
  );
}
