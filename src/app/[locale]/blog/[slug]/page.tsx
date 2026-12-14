import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Breadcrumbs } from "@/components/common/breadcrumbs";
import { FaqList } from "@/components/common/faq-list";
import { blogPosts, getPost, sortedPosts } from "@/content/blog/posts";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { alternatesFor, metaDescription, ogImage, pageTitle } from "@/lib/seo";
import { JsonLd } from "@/components/seo/json-ld";
import { blogPostingJsonLd, faqPageJsonLd } from "@/lib/jsonld";

// Unknown slugs fall through to notFound() below, which renders the localized 404 with the site shell.
export const dynamicParams = true;

export function generateStaticParams() {
  return blogPosts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return {};
  return {
    title: pageTitle(post.title),
    description: metaDescription(post.description),
    alternates: alternatesFor(`/blog/${post.slug}`),
    authors: [{ name: post.author.name }],
    openGraph: {
      type: "article",
      title: post.title,
      description: post.description,
      url: `/blog/${post.slug}`,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      authors: [post.author.name],
      images: [ogImage(`/og/blog/${post.slug}`, post.title)],
    },
    twitter: { card: "summary_large_image", images: [`/og/blog/${post.slug}`] },
  };
}

export default async function BlogPostPage({ params }: PageProps<"/[locale]/blog/[slug]">) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const post = getPost(slug);
  if (!post) notFound();
  const { default: Body } = (await import(`@/content/blog/${slug}.mdx`)) as {
    default: React.ComponentType;
  };
  const more = sortedPosts()
    .filter((p) => p.slug !== slug)
    .slice(0, 3);

  return (
    <div className="container-page py-8 md:py-12">
      <JsonLd data={[blogPostingJsonLd(post), faqPageJsonLd(post.faqs)]} />
      <article className="mx-auto max-w-3xl">
        <Breadcrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Blog", href: "/blog" },
            { name: post.title, href: `/blog/${post.slug}` },
          ]}
        />
        <header className="mt-6">
          <p className="text-xs font-medium tracking-[0.15em] text-gold-text uppercase">
            {post.topic}
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-primary md:text-5xl">{post.title}</h1>
          <p className="mt-4 text-sm text-muted-foreground">
            By <span className="font-medium text-foreground">{post.author.name}</span> (
            {post.author.role}) · Published{" "}
            <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
            {post.updatedAt !== post.publishedAt && (
              <>
                {" "}
                · Updated <time dateTime={post.updatedAt}>{formatDate(post.updatedAt)}</time>
              </>
            )}{" "}
            · {post.readingMinutes} min read
          </p>
        </header>

        <div className="mt-8 text-[1.05rem] text-foreground/90 [&>p:first-child]:text-lg [&>p:first-child]:leading-relaxed">
          <Body />
        </div>

        {post.faqs.length > 0 && (
          <section aria-labelledby="post-faq" className="mt-12">
            <h2 id="post-faq" className="mb-4 text-2xl font-semibold">
              Frequently asked questions
            </h2>
            <FaqList faqs={post.faqs} />
          </section>
        )}

        {post.related.length > 0 && (
          <nav aria-label="Related pages" className="mt-10 flex flex-wrap gap-2">
            {post.related.map((r) => (
              <Link
                key={r.href}
                href={r.href}
                className="inline-flex min-h-11 items-center rounded-full border px-4 text-sm hover:border-primary"
              >
                {r.label} →
              </Link>
            ))}
          </nav>
        )}
      </article>

      <section aria-labelledby="more" className="mx-auto mt-16 max-w-5xl">
        <h2 id="more" className="mb-4 text-2xl font-semibold">
          More from the journal
        </h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {more.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/blog/${p.slug}`}
                className="block h-full rounded-xl border bg-card p-5 hover:border-primary"
              >
                <span className="font-semibold">{p.title}</span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {p.readingMinutes} min read
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
