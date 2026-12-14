import type { Metadata } from "next";
import { faqPageJsonLd, howToJsonLd } from "@/lib/jsonld";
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
import { FaqList } from "@/components/common/faq-list";
import { KeyFacts } from "@/components/common/key-facts";
import { Button } from "@/components/ui/button";
import { storeFaqs } from "@/content/faqs";
import { howToOrderSteps } from "@/content/guides";
import { Link } from "@/i18n/navigation";
import { isWhatsAppOrdering, siteConfig } from "@/config/site";

const wa = isWhatsAppOrdering();

export const metadata: Metadata = {
  title: "How to Order – Step-by-Step Guide",
  description: wa
    ? "How to order from Vastra By RooMi: add to cart, place your order without an account, send it on WhatsApp, then pay by UPI once we confirm."
    : "How to order from Vastra By RooMi in 7 steps: choose, check out without an account, pay by UPI, enter your UTR and confirm on WhatsApp.",
  alternates: alternatesFor("/how-to-order"),
};

export default async function HowToOrderPage({ params }: PageProps<"/[locale]/how-to-order">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const p = siteConfig.policies;
  return (
    <div className="container-page py-8 md:py-12">
      <JsonLd
        data={[
          howToJsonLd({
            name: "How to order from Vastra By RooMi",
            description: wa
              ? "Order without an account: add to cart, enter delivery details, place the order, send it on WhatsApp and pay by UPI after we confirm."
              : "Order without an account: add to cart, enter delivery details, pay by UPI, enter your UTR and confirm on WhatsApp.",
            path: "/how-to-order",
            steps: howToOrderSteps,
            totalTimeIso: "PT3M",
          }),
          faqPageJsonLd([storeFaqs.cod, storeFaqs.whatsappConfirm, storeFaqs.tracking]),
        ]}
      />
      <ContentHeader
        title="How to order"
        lede={
          wa
            ? "Ordering takes about 3 minutes and needs no account: add items to your cart, enter your delivery details and place your order, then send it to us on WhatsApp. We confirm availability and your size, share our UPI details, and ship once you've paid."
            : "Ordering takes about 3 minutes and needs no account: add items to your cart, enter your delivery details, pay the exact amount by UPI, then confirm on WhatsApp. Your order is confirmed once we verify the payment."
        }
        crumbs={[
          { name: "Home", href: "/" },
          { name: "How to order", href: "/how-to-order" },
        ]}
        updated={CONTENT_UPDATED}
      />
      <ContentLayout
        aside={
          <KeyFacts
            facts={[
              { label: "Time needed", value: "About 3 minutes" },
              { label: "Account", value: "Not required" },
              {
                label: "Payment",
                value: wa
                  ? "UPI after we confirm on WhatsApp (no COD)"
                  : "UPI only (no COD, no cards)",
              },
              {
                label: "Confirmation",
                value: wa ? "On WhatsApp" : "On WhatsApp after payment verification",
              },
              {
                label: "Dispatch",
                value: `Within ${p.dispatchDays.max} business days of ${wa ? "payment" : "verification"}`,
              },
            ]}
          />
        }
      >
        <section aria-labelledby="steps">
          <h2 id="steps" className="mb-5 text-2xl font-semibold">
            {howToOrderSteps.length} steps to order
          </h2>
          <Steps steps={howToOrderSteps} />
          <Button asChild size="lg" className="mt-8">
            <Link href="/shop">Start shopping</Link>
          </Button>
        </section>
        <Answer
          id="no-account"
          question="Do I need an account to order?"
          answer="No. You only enter your name, mobile number and delivery address at checkout. Your Order ID and mobile number are all you need to track your order later."
        />
        <Answer
          id="after"
          question={
            wa
              ? "What happens after I send my order on WhatsApp?"
              : "What happens after I confirm on WhatsApp?"
          }
          answer={
            wa
              ? `We reply to confirm stock, your size and the total, and share our UPI details. Once your payment arrives we mark the order as paid, send your PDF receipt, dispatch within ${p.dispatchDays.max} business days and share the courier tracking number on WhatsApp.`
              : `Our team checks your UTR against the payment received, marks your order as paid and sends you a PDF receipt. We dispatch within ${p.dispatchDays.max} business days and share the courier tracking number on WhatsApp.`
          }
        >
          <p>
            Read more in{" "}
            <Link href="/how-to-pay-with-upi" className="text-primary underline">
              how to pay with UPI
            </Link>{" "}
            and{" "}
            <Link href="/shipping-returns" className="text-primary underline">
              shipping &amp; returns
            </Link>
            .
          </p>
        </Answer>
        <section aria-labelledby="order-faq">
          <h2 id="order-faq" className="mb-4 text-2xl font-semibold">
            Ordering questions
          </h2>
          <FaqList faqs={[storeFaqs.cod, storeFaqs.whatsappConfirm, storeFaqs.tracking]} />
        </section>
      </ContentLayout>
    </div>
  );
}
