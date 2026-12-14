import { categories } from "@/config/site";
import { categoryContent } from "@/content/categories";
import { formatINR } from "@/lib/format";
import { CATEGORY_SLUGS, mainImage, sellingPrice, type Category } from "@/lib/schemas/product";
import { listProducts } from "@/server/catalog";
import { imageAsPngDataUri, renderOgCard } from "@/server/og";

export const revalidate = 3600;

export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}

/** Share card: collection name, "N styles · from ₹X" and a cover from the top product. */
export async function GET(_req: Request, ctx: RouteContext<"/og/category/[category]">) {
  const { category } = await ctx.params;
  if (!(CATEGORY_SLUGS as readonly string[]).includes(category)) {
    return new Response("Not found", { status: 404 });
  }
  const c = categoryContent[category as Category];
  const items = (await listProducts({ category: category as Category, pageSize: 50 })).items;
  const from = items.length ? Math.min(...items.map(sellingPrice)) : undefined;
  const cover = items[0] ? mainImage(items[0]) : undefined;
  return renderOgCard({
    eyebrow: "Collection",
    title: c.h1,
    subtitle: from !== undefined ? `${items.length} styles · from ${formatINR(from)}` : c.lede,
    imageDataUri: cover ? await imageAsPngDataUri(cover.src, 460, 630) : null,
  });
}
