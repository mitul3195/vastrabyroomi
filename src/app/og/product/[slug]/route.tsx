import { categoryContent } from "@/content/categories";
import { formatINR } from "@/lib/format";
import { mainImage, sellingPrice } from "@/lib/schemas/product";
import { getAllProductSlugs, getProductBySlug } from "@/server/catalog";
import { imageAsPngDataUri, renderOgCard } from "@/server/og";

export const revalidate = 3600;

export async function generateStaticParams() {
  return (await getAllProductSlugs()).map((slug) => ({ slug }));
}

/** Share card: product cover image + name + price (and MRP when discounted). */
export async function GET(_req: Request, ctx: RouteContext<"/og/product/[slug]">) {
  const { slug } = await ctx.params;
  const p = await getProductBySlug(slug);
  if (!p) return new Response("Not found", { status: 404 });
  const img = mainImage(p);
  return renderOgCard({
    eyebrow: categoryContent[p.category].name,
    title: p.name,
    price: formatINR(sellingPrice(p)),
    mrp: p.salePaise !== undefined ? formatINR(p.pricePaise) : undefined,
    imageDataUri: img ? await imageAsPngDataUri(img.src, 460, 630) : null,
  });
}
