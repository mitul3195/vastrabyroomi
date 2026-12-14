import { blogPosts, getPost } from "@/content/blog/posts";
import { renderOgCard } from "@/server/og";

export const revalidate = 86400;

export function generateStaticParams() {
  return blogPosts.map((p) => ({ slug: p.slug }));
}

export async function GET(_req: Request, ctx: RouteContext<"/og/blog/[slug]">) {
  const { slug } = await ctx.params;
  const post = getPost(slug);
  if (!post) return new Response("Not found", { status: 404 });
  return renderOgCard({
    eyebrow: post.topic,
    title: post.title,
    subtitle: `${post.readingMinutes} min read · ${post.author.name}`,
  });
}
