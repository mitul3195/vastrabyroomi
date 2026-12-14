import type { Metadata } from "next";
import { alternatesFor } from "@/lib/seo";
import { setRequestLocale } from "next-intl/server";
import { ContentHeader } from "@/components/content/blocks";
import { sortedPosts } from "@/content/blog/posts";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Style & Beauty Blog",
  description:
    "Kurti styling guides, fabric comparisons, foundation shade tips for Indian skin and safe UPI shopping advice from Vastra By RooMi.",
  alternates: alternatesFor("/blog"),
};

export default async function BlogIndex({ params }: PageProps<"/[locale]/blog">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const posts = sortedPosts();
  return (
    <div className="container-page py-8 md:py-12">
      <ContentHeader
        title="Style & beauty journal"
        lede="Practical guides on choosing and styling kurtis, caring for fabrics, finding your shade and shopping safely with UPI."
        crumbs={[
          { name: "Home", href: "/" },
          { name: "Blog", href: "/blog" },
        ]}
      />
      <ul className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {posts.map((p) => (
          <li key={p.slug}>
            <article className="relative flex h-full flex-col rounded-xl border bg-card p-6 transition hover:border-primary">
              <p className="text-xs font-medium tracking-[0.15em] text-gold-text uppercase">
                {p.topic}
              </p>
              <h2 className="mt-2 text-xl font-semibold">
                <Link
                  href={`/blog/${p.slug}`}
                  className="after:absolute after:inset-0 hover:text-primary"
                >
                  {p.title}
                </Link>
              </h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                {p.excerpt}
              </p>
              <p className="mt-4 text-xs text-muted-foreground">
                <time dateTime={p.publishedAt}>{formatDate(p.publishedAt)}</time> ·{" "}
                {p.readingMinutes} min read
              </p>
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}
