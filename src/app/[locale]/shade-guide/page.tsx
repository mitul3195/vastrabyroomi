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
  DataTable,
  Steps,
} from "@/components/content/blocks";
import { FaqList } from "@/components/common/faq-list";
import { KeyFacts } from "@/components/common/key-facts";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { storeFaqs } from "@/content/faqs";
import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/config/site";
import { brandWhatsAppUrl } from "@/lib/whatsapp";
import { listProducts } from "@/server/catalog";

export const metadata: Metadata = {
  title: "Shade Guide for Indian Skin Tones",
  description:
    "Find your foundation and lipstick shade for Indian skin: identify your undertone, swatch on the jawline, and see which of our shades suit fair to deep skin.",
  alternates: alternatesFor("/shade-guide"),
};

export default async function ShadeGuidePage({ params }: PageProps<"/[locale]/shade-guide">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const cosmetics = (await listProducts({ category: "cosmetics", pageSize: 50 })).items.filter(
    (p) => p.shades.length,
  );

  return (
    <div className="container-page py-8 md:py-12">
      <JsonLd data={faqPageJsonLd([storeFaqs.shadeMatch, storeFaqs.patchTest])} />
      <ContentHeader
        title="Shade guide for Indian skin"
        lede="Find your undertone first — warm, cool or neutral — then match depth on your jawline in daylight. Our shade names start with W, N or C so you can pick the right undertone at a glance."
        crumbs={[
          { name: "Home", href: "/" },
          { name: "Shade guide", href: "/shade-guide" },
        ]}
        updated={CONTENT_UPDATED}
      />
      <ContentLayout
        aside={
          <KeyFacts
            facts={[
              { label: "W", value: "Warm undertone (golden, peachy)" },
              { label: "N", value: "Neutral undertone (mix)" },
              { label: "C", value: "Cool undertone (pink, rosy)" },
              { label: "Best light", value: "Natural daylight near a window" },
              { label: "Patch test", value: "Behind the ear, wait 24 hours" },
            ]}
          />
        }
      >
        <section aria-labelledby="undertone">
          <h2 id="undertone" className="mb-5 text-2xl font-semibold">
            How to find your undertone
          </h2>
          <Steps
            steps={[
              {
                title: "Vein test",
                text: "Look at your wrist veins in daylight: greenish → warm, bluish or purple → cool, a mix → neutral.",
              },
              {
                title: "Jewellery test",
                text: "If gold makes your skin glow, you're likely warm; if silver does, cool; if both, neutral.",
              },
              {
                title: "Sun test",
                text: "Tan easily and rarely burn → usually warm; burn first → usually cool.",
              },
            ]}
          />
          <p className="mt-4 text-muted-foreground">
            Most Indian skin tones are warm or neutral, but cool undertones are common too — trust
            the tests over your skin depth.
          </p>
        </section>

        <section aria-labelledby="foundation">
          <h2 id="foundation" className="mb-5 text-2xl font-semibold">
            How to match foundation
          </h2>
          <Steps
            steps={[
              {
                title: "Pick two or three shades",
                text: "Choose shades with your undertone letter around your depth.",
              },
              {
                title: "Swatch on the jawline",
                text: "Apply thin stripes from cheek to jaw, not on your hand or wrist.",
              },
              {
                title: "Check in daylight",
                text: "The shade that disappears into your skin and neck is your match.",
              },
            ]}
          />
        </section>

        {cosmetics.length > 0 && (
          <section aria-labelledby="our-shades">
            <h2 id="our-shades" className="mb-4 text-2xl font-semibold">
              Our shades and who they suit
            </h2>
            <DataTable
              caption="Cosmetic shades with undertone and suitable skin tones"
              head={["Shade", "Product", "Undertone", "Suits skin"]}
              rows={cosmetics.flatMap((p) =>
                p.shades.map((s) => [
                  <span key="s" className="flex items-center gap-2">
                    <span
                      aria-hidden
                      className="size-4 shrink-0 rounded-full border"
                      style={{ backgroundColor: s.hex }}
                    />
                    {s.name}
                  </span>,
                  <Link key="p" href={`/product/${p.slug}`} className="text-primary underline">
                    {p.name}
                  </Link>,
                  s.undertone ?? "Universal",
                  s.skinTones.length ? s.skinTones.join(", ") : "Most skin tones",
                ]),
              )}
            />
          </section>
        )}

        <Answer
          id="lipstick"
          question="Which lipstick shade suits Indian skin?"
          answer="Rosewood and mauve nudes work for most light-to-tan Indian skin every day. Warm undertones glow in brick red and terracotta; cool undertones suit berry and wine; deep skin looks striking in plum and wine. A classic blue-red suits almost everyone for occasions."
        />

        <section aria-labelledby="shade-faq">
          <h2 id="shade-faq" className="mb-4 text-2xl font-semibold">
            Shade & safety questions
          </h2>
          <FaqList faqs={[storeFaqs.shadeMatch, storeFaqs.patchTest]} />
        </section>

        <section aria-labelledby="shade-help" className="rounded-xl bg-whatsapp/10 p-6">
          <h2 id="shade-help" className="text-xl font-semibold">
            Get a shade recommendation
          </h2>
          <p className="mt-1 text-muted-foreground">
            Send us a daylight selfie without makeup and we&apos;ll suggest a shade.
          </p>
          <Button asChild variant="whatsapp" className="mt-4">
            <a
              href={brandWhatsAppUrl(
                `Hi ${siteConfig.name}, please help me find my foundation / lipstick shade.`,
              )}
              rel="noopener"
            >
              <WhatsAppIcon className="size-5" /> Ask on WhatsApp
            </a>
          </Button>
        </section>
      </ContentLayout>
    </div>
  );
}
