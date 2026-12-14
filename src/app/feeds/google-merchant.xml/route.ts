import { listProducts } from "@/server/catalog";
import { buildMerchantFeed } from "@/server/merchant-feed";

export const revalidate = 3600;

/** Google Merchant Center product feed — add this URL as a scheduled fetch in Merchant Center. */
export async function GET() {
  const products = (await listProducts({ pageSize: 10_000 })).items;
  return new Response(buildMerchantFeed(products), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Robots-Tag": "noindex",
    },
  });
}
