import type { Metadata } from "next";
import { faqPageJsonLd, howToJsonLd } from "@/lib/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { alternatesFor } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import {
  Answer,
  ContentHeader,
  ContentLayout,
  CONTENT_UPDATED,
  Steps,
} from "@/components/content/blocks";
import { FaqList } from "@/components/common/faq-list";
import { KeyFacts } from "@/components/common/key-facts";
import { moreFaqs, storeFaqs } from "@/content/faqs";
import { upiPaySteps } from "@/content/guides";
import { Link } from "@/i18n/navigation";
import { isWhatsAppOrdering, siteConfig } from "@/config/site";

const wa = isWhatsAppOrdering();

export const metadata: Metadata = {
  title: "How to Pay with UPI – Safe Steps",
  description: wa
    ? "Pay for your Vastra By RooMi order with Google Pay, PhonePe, Paytm or BHIM after we confirm it on WhatsApp — check the payee, approve with your PIN, share the UTR."
    : "Pay for your Vastra By RooMi order with Google Pay, PhonePe, Paytm or BHIM: scan the QR, approve with your PIN, enter the 12-digit UTR, confirm on WhatsApp.",
  alternates: alternatesFor("/how-to-pay-with-upi"),
};

export default async function HowToPayPage({ params }: PageProps<"/[locale]/how-to-pay-with-upi">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="container-page py-8 md:py-12">
      <JsonLd
        data={[
          howToJsonLd({
            name: "How to pay with UPI",
            description: wa
              ? "After we confirm your order on WhatsApp, pay the total from any UPI app and share the 12-digit UTR in the chat."
              : "Pay the exact order total from any UPI app, then enter the 12-digit UTR and confirm on WhatsApp.",
            path: "/how-to-pay-with-upi",
            steps: upiPaySteps,
            totalTimeIso: "PT2M",
          }),
          faqPageJsonLd([
            moreFaqs.utr,
            moreFaqs.upiSafe,
            storeFaqs.whatsappConfirm,
            storeFaqs.cod,
            moreFaqs.receipt,
          ]),
        ]}
      />
      <ContentHeader
        title="How to pay with UPI"
        lede={
          wa
            ? `Send your order on WhatsApp first. Once we confirm it, we share our UPI details — pay the confirmed total to ${siteConfig.payment.upiPayeeName} from any UPI app, approve with your UPI PIN, and send us the 12-digit UTR or a screenshot in the chat.`
            : `Pay the exact order total to ${siteConfig.payment.upiPayeeName} from any UPI app by scanning the QR code or tapping “Pay with UPI app”, approve it with your UPI PIN, then enter the 12-digit UTR on your order page and confirm on WhatsApp.`
        }
        crumbs={[
          { name: "Home", href: "/" },
          { name: "How to pay with UPI", href: "/how-to-pay-with-upi" },
        ]}
        updated={CONTENT_UPDATED}
      />
      <ContentLayout
        aside={
          <KeyFacts
            facts={[
              { label: "Apps", value: "Google Pay, PhonePe, Paytm, BHIM, any bank UPI app" },
              { label: "Payee name", value: siteConfig.payment.upiPayeeName },
              {
                label: "Amount",
                value: wa ? "Exactly the total we confirm on WhatsApp" : "Exactly your order total",
              },
              { label: "Reference", value: "12-digit UTR from your UPI app" },
              { label: "Never share", value: "Your UPI PIN or OTP" },
            ]}
          />
        }
      >
        <section aria-labelledby="pay-steps">
          <h2 id="pay-steps" className="mb-5 text-2xl font-semibold">
            Pay in {upiPaySteps.length} steps
          </h2>
          <Steps steps={upiPaySteps} />
        </section>

        <Answer
          id="what-is-upi"
          question="What is UPI?"
          answer="UPI (Unified Payments Interface) is India's instant bank-to-bank payment system run by NPCI. You pay from your own banking or UPI app and approve every payment with your private UPI PIN, so the shop never sees your bank details."
        />

        <Answer id="utr" question={moreFaqs.utr.question} answer={moreFaqs.utr.answer}>
          <p>
            In Google Pay, open the transaction and look for <strong>UPI transaction ID</strong>; in
            PhonePe, tap the payment and find <strong>UTR</strong>; in Paytm, open the payment and
            look for <strong>UPI Ref No.</strong>
            The exact wording varies by app version.
          </p>
        </Answer>

        <section
          aria-labelledby="safety"
          className="rounded-xl border border-success/30 bg-success/5 p-5"
        >
          <h2 id="safety" className="flex items-center gap-2 text-2xl font-semibold">
            <ShieldCheck className="size-6 text-success" aria-hidden /> Paying safely
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-muted-foreground">
            <li>
              You only need your UPI PIN to <strong>send</strong> money — never to receive it.
            </li>
            <li>Check the payee name is {siteConfig.payment.upiPayeeName} before approving.</li>
            <li>
              {wa
                ? `Pay only to the UPI ID or QR code we send from our official WhatsApp number, +${siteConfig.contact.whatsappNumber}.`
                : "Pay only from the QR code or UPI ID shown on your own order page on our website."}
            </li>
            <li>We will never call or message you asking for your PIN, OTP or screen-sharing.</li>
            <li>
              If you&apos;re unsure about any request, contact us via the{" "}
              <Link href="/contact" className="text-primary underline">
                contact page
              </Link>
              .
            </li>
          </ul>
        </section>

        <Answer
          id="iphone"
          question="Why doesn't the UPI button work on my iPhone or computer?"
          answer={
            wa
              ? "Computers don't have UPI apps, and some UPI links don't open on iPhone. Copy the UPI ID we send on WhatsApp into your phone's UPI app, or scan our QR code with your phone, and pay the exact amount."
              : "Some UPI apps don't open from website links on iPhone, and computers don't have UPI apps. Scan the QR code with your phone instead, or copy our UPI ID and pay the exact amount in your app."
          }
        />

        <section aria-labelledby="upi-faq">
          <h2 id="upi-faq" className="mb-4 text-2xl font-semibold">
            Payment questions
          </h2>
          <FaqList
            faqs={[moreFaqs.upiSafe, storeFaqs.whatsappConfirm, storeFaqs.cod, moreFaqs.receipt]}
          />
        </section>
      </ContentLayout>
    </div>
  );
}
