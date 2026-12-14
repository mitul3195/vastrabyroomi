import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { FaqList } from "@/components/common/faq-list";
import { checkoutFaqs } from "@/content/faqs";
import { isWhatsAppOrdering } from "@/config/site";
import { NOINDEX } from "@/lib/seo";
import { TrackOnMount } from "@/components/analytics/analytics";

export const metadata: Metadata = {
  title: "Checkout",
  robots: NOINDEX,
  alternates: { canonical: "/checkout" },
};

export default async function CheckoutPage({ params }: PageProps<"/[locale]/checkout">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="container-page py-8 md:py-12">
      <TrackOnMount event="begin_checkout" />
      <h1 className="text-3xl font-semibold text-primary md:text-4xl">Checkout</h1>
      <ol
        className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"
        aria-label="Checkout steps"
      >
        <li>
          <span className="font-semibold text-foreground" aria-current="step">
            1. Details
          </span>
        </li>
        {isWhatsAppOrdering() ? (
          <>
            <li>2. Send order on WhatsApp</li>
            <li>3. Pay by UPI after we confirm</li>
          </>
        ) : (
          <>
            <li>2. Pay via UPI</li>
            <li>3. Confirm on WhatsApp</li>
          </>
        )}
      </ol>
      <div className="mt-8">
        <CheckoutForm />
      </div>
      <section aria-labelledby="checkout-help" className="mt-16 max-w-3xl">
        <h2 id="checkout-help" className="mb-4 text-2xl font-semibold">
          Ordering &amp; delivery help
        </h2>
        <FaqList faqs={checkoutFaqs} />
      </section>
    </div>
  );
}
