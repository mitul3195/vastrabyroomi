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
} from "@/components/content/blocks";
import { FaqList } from "@/components/common/faq-list";
import { KeyFacts } from "@/components/common/key-facts";
import { storeFaqs } from "@/content/faqs";
import { fabrics } from "@/content/guides";
import { Link } from "@/i18n/navigation";

export const metadata: Metadata = {
  title: "Fabric Guide: Cotton vs Rayon vs Georgette",
  description:
    "Compare cotton, rayon, georgette, chanderi and khadi kurtis: feel, best season, occasions and how to wash each fabric so it lasts.",
  alternates: alternatesFor("/fabric-guide"),
};

export default async function FabricGuidePage({ params }: PageProps<"/[locale]/fabric-guide">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="container-page py-8 md:py-12">
      <JsonLd data={faqPageJsonLd([storeFaqs.fabricCare])} />
      <ContentHeader
        title="Fabric guide"
        lede="Choose cotton or khadi for hot days and the office, rayon when you want a soft drape, georgette for flowy festive looks and chanderi for weddings and pujas. Here's how they compare and how to care for each."
        crumbs={[
          { name: "Home", href: "/" },
          { name: "Fabric guide", href: "/fabric-guide" },
        ]}
        updated={CONTENT_UPDATED}
      />
      <ContentLayout
        aside={
          <KeyFacts
            facts={[
              { label: "Most breathable", value: "Cotton and khadi" },
              { label: "Best drape", value: "Rayon and georgette" },
              { label: "Most festive", value: "Chanderi and georgette" },
              { label: "Easiest care", value: "Cotton (machine-washable cold)" },
              { label: "Dry clean", value: "Chanderi; georgette first wash" },
            ]}
          />
        }
      >
        <section aria-labelledby="compare">
          <h2 id="compare" className="mb-4 text-2xl font-semibold">
            Fabric comparison
          </h2>
          <DataTable
            caption="Comparison of kurti fabrics"
            head={["Fabric", "Feel", "Best season", "Best for", "Care", "Creasing"]}
            rows={fabrics.map((f) => [f.name, f.feel, f.season, f.bestFor, f.care, f.wrinkle])}
          />
        </section>

        <Answer
          id="cotton-vs-rayon"
          question="Cotton or rayon — which is better for a kurti?"
          answer="Cotton is better for heat, sweat and frequent washing: it breathes, absorbs moisture and is opaque. Rayon is better when you want a softer, more fluid drape and a slightly dressier look, but it needs gentler, cold washing because it can shrink."
        />
        <Answer
          id="georgette"
          question="Is georgette comfortable for long functions?"
          answer="Yes, when it's lined. Georgette is light and doesn't crease much, which makes it ideal for long festive days, but it is slightly sheer — our georgette kurtis are lined with cotton or a cotton blend for comfort and coverage."
        />
        <Answer
          id="chanderi"
          question="What is chanderi fabric?"
          answer="Chanderi is a lightweight, slightly sheer handwoven fabric from Chanderi in Madhya Pradesh, usually silk-cotton, known for its subtle sheen and zari motifs. It looks rich for weddings and festivals yet feels far lighter than pure silk. Dry clean it to protect the zari."
        />
        <section aria-labelledby="care">
          <h2 id="care" className="mb-4 text-2xl font-semibold">
            Care tips that make kurtis last
          </h2>
          <FaqList faqs={[storeFaqs.fabricCare]} />
          <p className="mt-4 text-muted-foreground">
            Each product page lists the exact fabric composition and care steps. Browse{" "}
            <Link href="/shop/kurtis" className="text-primary underline">
              kurtis
            </Link>{" "}
            or{" "}
            <Link href="/shop/kurta-sets" className="text-primary underline">
              kurta sets
            </Link>{" "}
            by fabric using the filters.
          </p>
        </section>
      </ContentLayout>
    </div>
  );
}
