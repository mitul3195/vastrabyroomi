import type { Metadata } from "next";
import { alternatesFor } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { ContentHeader, CONTENT_UPDATED } from "@/components/content/blocks";
import { KeyFacts } from "@/components/common/key-facts";
import { Link } from "@/i18n/navigation";
import { LogoBadge } from "@/components/layout/logo";
import { brandDescriptions, brandFacts } from "@/content/brand";
import { absoluteUrl, isPlaceholder, siteConfig, socialProfiles } from "@/config/site";

export const metadata: Metadata = {
  title: "Press & Brand Facts",
  description:
    "Official brand descriptions (50, 100 and 250 words), key facts, logo and contact details for writing about Vastra By RooMi.",
  alternates: alternatesFor("/press-and-citations"),
};

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

export default async function PressPage({ params }: PageProps<"/[locale]/press-and-citations">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const blocks = [
    { id: "desc-50", title: "Short description (≈50 words)", text: brandDescriptions.short },
    { id: "desc-100", title: "Medium description (≈100 words)", text: brandDescriptions.medium },
    { id: "desc-250", title: "Long description (≈250 words)", text: brandDescriptions.long },
  ];
  const email = isPlaceholder(siteConfig.contact.email) ? null : siteConfig.contact.email;

  return (
    <div className="container-page py-8 md:py-12">
      <ContentHeader
        title="Press & brand facts"
        lede={`Writing about ${siteConfig.name}? Use the descriptions and facts below — they're kept up to date and free to quote.`}
        crumbs={[
          { name: "Home", href: "/" },
          { name: "Press & brand facts", href: "/press-and-citations" },
        ]}
        updated={CONTENT_UPDATED}
      />
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="max-w-3xl space-y-8">
          <section aria-labelledby="name">
            <h2 id="name" className="text-2xl font-semibold">
              Name and spelling
            </h2>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              Please write the name exactly as{" "}
              <strong className="text-foreground">{siteConfig.name}</strong> — “Vastra”, “By” and
              “RooMi” each start with a capital letter, and “RooMi” has a capital M. The tagline is
              “{siteConfig.tagline}”. Website:{" "}
              <span className="font-mono">{absoluteUrl("/").replace(/\/$/, "")}</span>.
            </p>
          </section>
          {blocks.map((b) => (
            <section key={b.id} aria-labelledby={b.id}>
              <h2 id={b.id} className="text-2xl font-semibold">
                {b.title}
              </h2>
              <blockquote className="mt-3 space-y-3 rounded-xl border-l-4 border-gold bg-accent/50 p-4 leading-relaxed">
                {b.text.split("\n\n").map((p) => (
                  <p key={p.slice(0, 30)}>{p}</p>
                ))}
              </blockquote>
              <p className="mt-1 text-xs text-muted-foreground">{words(b.text)} words</p>
            </section>
          ))}
          <section aria-labelledby="logo">
            <h2 id="logo" className="text-2xl font-semibold">
              Logo
            </h2>
            <div className="mt-3 flex items-center justify-center rounded-xl border bg-card p-8">
              <LogoBadge size={240} className="size-60" />
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              <a href="/logo.png" download className="text-primary underline">
                Download the logo (PNG, 512×512)
              </a>
              . Brand colours: maroon (#7A1E34) and gold (#7D5F1A); headings in Playfair Display.
              For a high-resolution file,{" "}
              <Link href="/contact" className="text-primary underline">
                contact us
              </Link>
              .
            </p>
          </section>
          <section aria-labelledby="press-contact">
            <h2 id="press-contact" className="text-2xl font-semibold">
              Press contact
            </h2>
            <p className="mt-3 text-muted-foreground">
              {email ? (
                <>
                  Email{" "}
                  <a href={`mailto:${email}`} className="text-primary underline">
                    {email}
                  </a>{" "}
                  or use our{" "}
                  <Link href="/contact" className="text-primary underline">
                    contact page
                  </Link>
                  .
                </>
              ) : (
                <>
                  Use our{" "}
                  <Link href="/contact" className="text-primary underline">
                    contact page
                  </Link>
                  .
                </>
              )}
            </p>
            {socialProfiles().length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {socialProfiles().map((u) => (
                  <li key={u}>
                    <a
                      href={u}
                      target="_blank"
                      rel="me noopener"
                      className="text-primary underline"
                    >
                      {u}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="lg:sticky lg:top-24 lg:self-start">
          <KeyFacts title="Key facts" facts={brandFacts} />
        </div>
      </div>
    </div>
  );
}
