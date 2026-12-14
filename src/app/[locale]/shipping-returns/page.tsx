import type { Metadata } from "next";
import { faqPageJsonLd } from "@/lib/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { alternatesFor } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import {
  Answer,
  ContentHeader,
  ContentLayout,
  CONTENT_UPDATED,
  Steps,
} from "@/components/content/blocks";
import { KeyFacts } from "@/components/common/key-facts";
import { FaqList } from "@/components/common/faq-list";
import { storeFaqs } from "@/content/faqs";
import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/config/site";
import { formatINR } from "@/lib/format";

export const metadata: Metadata = {
  title: "Shipping, Returns & Exchanges",
  description:
    "Delivery times, shipping charges, free-shipping threshold and how size exchanges work at Vastra By RooMi. Cosmetics hygiene policy explained.",
  alternates: alternatesFor("/shipping-returns"),
};

export default async function ShippingReturnsPage({
  params,
}: PageProps<"/[locale]/shipping-returns">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = siteConfig.policies;
  const free = formatINR(p.freeShippingThresholdPaise);
  const fee = formatINR(p.shippingFeePaise);

  return (
    <div className="container-page py-8 md:py-12">
      <JsonLd data={faqPageJsonLd([storeFaqs.tracking, storeFaqs.cod, storeFaqs.sizing])} />
      <ContentHeader
        title="Shipping, returns & exchanges"
        lede={`We ship across India in ${p.deliveryDays.min}–${p.deliveryDays.max} business days. Shipping is free on orders of ${free} or more, and unworn apparel can be exchanged for size within ${p.returnWindowDays} days of delivery.`}
        crumbs={[
          { name: "Home", href: "/" },
          { name: "Shipping & returns", href: "/shipping-returns" },
        ]}
        updated={CONTENT_UPDATED}
      />
      <ContentLayout
        aside={
          <KeyFacts
            facts={[
              {
                label: "Dispatch",
                value: `${p.dispatchDays.min}–${p.dispatchDays.max} business days after payment is verified`,
              },
              {
                label: "Delivery",
                value: `${p.deliveryDays.min}–${p.deliveryDays.max} business days`,
              },
              { label: "Shipping fee", value: `${fee} below ${free}; free at ${free}+` },
              { label: "Exchange window", value: `${p.returnWindowDays} days from delivery` },
              { label: "Cosmetics", value: "Non-returnable once opened" },
              {
                label: "Cash on delivery",
                value: p.codAvailable ? "Available" : "Not available (UPI only)",
              },
            ]}
          />
        }
      >
        <Answer
          id="delivery-time"
          question="How long does delivery take?"
          answer={`Orders are dispatched within ${p.dispatchDays.min}–${p.dispatchDays.max} business days after we verify your UPI payment and usually arrive in ${p.deliveryDays.min}–${p.deliveryDays.max} business days. Remote pincodes can take a little longer. We send the courier name and tracking number on WhatsApp when your parcel ships.`}
        >
          <p>
            Business days are Monday to Saturday, excluding public holidays. You can check progress
            any time on the{" "}
            <Link href="/track-order" className="text-primary underline">
              track order
            </Link>{" "}
            page with your Order ID and mobile number.
          </p>
        </Answer>

        <Answer
          id="shipping-cost"
          question="How much does shipping cost?"
          answer={`Shipping is free when your order total after any coupon is ${free} or more. Below that, a flat ${fee} is charged anywhere in India. The exact shipping amount is shown in your order summary before you pay.`}
        />

        <Answer
          id="exchange"
          question="Can I exchange a size?"
          answer={`Yes. Unworn apparel with original tags can be exchanged for another size within ${p.returnWindowDays} days of delivery, subject to stock. If your size is unavailable we'll offer another product of the same value or a refund of the item price.`}
        >
          <Steps
            steps={[
              {
                title: "Message us on WhatsApp",
                text: `Send your Order ID and the size you need within ${p.returnWindowDays} days of delivery.`,
              },
              {
                title: "Pack the item",
                text: "Keep it unworn and unwashed with all tags attached, in its original packaging if possible.",
              },
              {
                title: "Pickup or drop-off",
                text: "We'll arrange a reverse pickup where available, or share the address to send it to.",
              },
              {
                title: "Receive your new size",
                text: "We dispatch the replacement once the returned item reaches us and passes a quick check.",
              },
            ]}
          />
        </Answer>

        <Answer
          id="cosmetics-returns"
          question="Can I return cosmetics?"
          answer="For hygiene reasons, opened or used cosmetics can't be returned. If a cosmetic arrives damaged or with a broken seal, message us on WhatsApp within 48 hours of delivery with photos and your Order ID and we'll send a replacement."
        />

        <Answer
          id="damaged"
          question="What if my order arrives damaged or wrong?"
          answer="Message us on WhatsApp within 48 hours of delivery with photos of the item, the packaging and your Order ID. We'll replace the item or refund it — at no cost to you."
        />

        <Answer
          id="refunds"
          question="How are refunds paid?"
          answer="Approved refunds are sent back to the UPI ID you paid from, usually within 5–7 business days of approval. We'll confirm on WhatsApp when the refund is made."
        >
          <p>
            If an order is cancelled before dispatch, the full amount is refunded. Shipping charges
            are refunded only if the order was cancelled by us or arrived damaged or wrong.
          </p>
        </Answer>

        <section aria-labelledby="sr-faq">
          <h2 id="sr-faq" className="mb-4 text-2xl font-semibold">
            Related questions
          </h2>
          <FaqList faqs={[storeFaqs.tracking, storeFaqs.cod, storeFaqs.sizing]} />
        </section>
      </ContentLayout>
    </div>
  );
}
