import type { Metadata } from "next";
import { faqPageJsonLd } from "@/lib/jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import { alternatesFor } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { ContentHeader, CONTENT_UPDATED } from "@/components/content/blocks";
import { FaqList } from "@/components/common/faq-list";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { faqGroups } from "@/content/faqs";
import { brandWhatsAppUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "FAQ – Orders, UPI, Delivery & Sizing",
  description:
    "Answers about UPI payment, WhatsApp order confirmation, COD, delivery times, shipping charges, exchanges, kurti sizing, fabric care and cosmetics shades.",
  alternates: alternatesFor("/faq"),
};

export default async function FaqPage({ params }: PageProps<"/[locale]/faq">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="container-page py-8 md:py-12">
      <JsonLd data={faqPageJsonLd(faqGroups.flatMap((g) => g.faqs))} />
      <ContentHeader
        title="Frequently asked questions"
        lede="Quick answers about ordering, UPI payment, delivery, exchanges, sizing and cosmetics. Can't find yours? Ask us on WhatsApp."
        crumbs={[
          { name: "Home", href: "/" },
          { name: "FAQ", href: "/faq" },
        ]}
        updated={CONTENT_UPDATED}
      />
      <nav aria-label="FAQ topics" className="mt-6">
        <ul className="flex flex-wrap gap-2">
          {faqGroups.map((g) => (
            <li key={g.id}>
              <a
                href={`#${g.id}`}
                className="inline-flex min-h-11 items-center rounded-full border px-4 text-sm hover:border-primary"
              >
                {g.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mt-8 max-w-3xl space-y-10">
        {faqGroups.map((g) => (
          <section key={g.id} id={g.id} aria-labelledby={`${g.id}-title`} className="scroll-mt-24">
            <h2 id={`${g.id}-title`} className="mb-4 text-2xl font-semibold">
              {g.title}
            </h2>
            <FaqList faqs={g.faqs} />
          </section>
        ))}
        <section aria-labelledby="still" className="rounded-xl bg-whatsapp/10 p-6">
          <h2 id="still" className="text-xl font-semibold">
            Still have a question?
          </h2>
          <Button asChild variant="whatsapp" className="mt-4">
            <a href={brandWhatsAppUrl()} rel="noopener">
              <WhatsAppIcon className="size-5" /> Ask on WhatsApp
            </a>
          </Button>
        </section>
      </div>
    </div>
  );
}
