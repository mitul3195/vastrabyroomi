import type { Metadata } from "next";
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
import { SizeChartTable } from "@/components/product/size-chart-table";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { brandWhatsAppUrl } from "@/lib/whatsapp";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Kurti Size Guide & Size Chart (S–6XL)",
  description:
    "Find your kurti and kurta set size: bust, waist and hip chart from S (34 in) to 6XL (50 in), how to measure yourself, and fit tips for each style.",
  alternates: alternatesFor("/size-guide"),
};

export default async function SizeGuidePage({ params }: PageProps<"/[locale]/size-guide">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="container-page py-8 md:py-12">
      <ContentHeader
        title="Size guide"
        lede="Measure your bust at the fullest point and match it to the chart: S fits a 34-inch bust, M 36, L 38, XL 40, XXL 42, 3XL 44, 4XL 46, 5XL 48 and 6XL 50. Between sizes? Choose the larger one for a relaxed fit."
        crumbs={[
          { name: "Home", href: "/" },
          { name: "Size guide", href: "/size-guide" },
        ]}
        updated={CONTENT_UPDATED}
      />
      <ContentLayout
        aside={
          <KeyFacts
            facts={[
              { label: "Sizes", value: "S, M, L, XL, XXL, 3XL, 4XL, 5XL, 6XL" },
              { label: "Bust range", value: "34 to 42 inches" },
              { label: "Ease", value: "Garments add 2–3 in at the bust" },
              { label: "Between sizes", value: "Pick the larger size" },
              {
                label: "Exchanges",
                value: `Size exchange within ${siteConfig.policies.returnWindowDays} days`,
              },
            ]}
          />
        }
      >
        <section aria-labelledby="chart">
          <h2 id="chart" className="mb-4 text-2xl font-semibold">
            Size chart (body measurements, inches)
          </h2>
          <SizeChartTable />
        </section>

        <section aria-labelledby="measure">
          <h2 id="measure" className="mb-5 text-2xl font-semibold">
            How to measure yourself
          </h2>
          <Steps
            steps={[
              {
                title: "Bust",
                text: "Wrap a soft measuring tape around the fullest part of your bust, keeping it level under your arms.",
              },
              {
                title: "Waist",
                text: "Measure around your natural waist — the narrowest part, just above the navel.",
              },
              {
                title: "Hip",
                text: "Stand with feet together and measure around the fullest part of your hips.",
              },
              {
                title: "Shoulder",
                text: "Measure from the edge of one shoulder to the other across your upper back.",
              },
            ]}
          />
          <p className="mt-4 text-sm text-muted-foreground">
            Wear light clothing and keep the tape snug but not tight.
          </p>
        </section>

        <Answer
          id="which-size"
          question="Which size should I choose if I'm between two sizes?"
          answer="Choose the larger size. Kurtis already include 2–3 inches of ease, so the larger size will feel relaxed rather than loose, while a tight bust or armhole is hard to fix. Straight kurtas can be taken in by a tailor more easily than let out."
        />
        <Answer
          id="style-fit"
          question="Do different kurti styles fit differently?"
          answer="Yes. Straight and short kurtas follow the chart closely. A-line and Anarkali styles are fitted at the bust and flare below, so choose by bust only. In 3-piece sets the pants have elasticated or drawstring waists that fit a range of sizes."
        />
        <section aria-labelledby="help" className="rounded-xl bg-whatsapp/10 p-6">
          <h2 id="help" className="text-xl font-semibold">
            Still unsure? Get personal size help
          </h2>
          <p className="mt-1 text-muted-foreground">
            Send us your bust, waist and hip measurements and the product you like.
          </p>
          <Button asChild variant="whatsapp" className="mt-4">
            <a
              href={brandWhatsAppUrl(
                `Hi ${siteConfig.name}, I need size help. My measurements are — bust: , waist: , hip: `,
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
