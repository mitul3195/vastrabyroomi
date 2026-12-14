import type { Metadata } from "next";
import { faqPageJsonLd } from "@/lib/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { alternatesFor } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { FaqList } from "@/components/common/faq-list";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { LookupForm } from "@/components/order/lookup-form";
import { storeFaqs } from "@/content/faqs";
import { brandWhatsAppUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Track Your Order",
  description:
    "Track your Vastra By RooMi order with your Order ID and mobile number — see payment verification, packing, shipping and delivery status.",
  alternates: alternatesFor("/track-order"),
};

export default async function TrackOrderPage({ params }: PageProps<"/[locale]/track-order">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="container-page py-8 md:py-12">
      <JsonLd
        data={faqPageJsonLd([storeFaqs.tracking, storeFaqs.delivery, storeFaqs.whatsappConfirm])}
      />
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <h1 className="text-3xl font-semibold text-primary md:text-4xl">Track your order</h1>
          <p className="mt-3 text-muted-foreground">
            Enter your Order ID and the mobile number you used at checkout. For your privacy, we
            only show an order when both match.
          </p>
          <div className="mt-6 max-w-md rounded-xl border bg-card p-5">
            <LookupForm />
          </div>
        </div>
        <div className="space-y-6">
          <section aria-labelledby="where-id">
            <h2 id="where-id" className="text-2xl font-semibold">
              Where do I find my Order ID?
            </h2>
            <p className="mt-2 leading-relaxed text-muted-foreground">
              Your Order ID looks like <strong className="text-foreground">VBR-20261129-001</strong>
              . It is shown on the payment page after checkout and is included in the WhatsApp
              message you send us to confirm your payment.
            </p>
          </section>
          <section aria-labelledby="track-help">
            <h2 id="track-help" className="mb-3 text-2xl font-semibold">
              Need help?
            </h2>
            <Button asChild variant="whatsapp">
              <a
                href={brandWhatsAppUrl("Hi Vastra By RooMi, I'd like to check my order status.")}
                rel="noopener"
              >
                <WhatsAppIcon className="size-5" /> Ask on WhatsApp
              </a>
            </Button>
          </section>
          <FaqList
            faqs={[storeFaqs.tracking, storeFaqs.delivery, storeFaqs.whatsappConfirm]}
            headingLevel="h3"
          />
        </div>
      </div>
    </div>
  );
}
