import { NextResponse } from "next/server";
import { toCsv } from "@/lib/csv";
import { PRODUCT_CSV_COLUMNS, productToCsvRow } from "@/lib/admin/product-csv";
import { adminOrNull } from "@/server/auth/admin";
import { getRepositories } from "@/server/repositories";

export const dynamic = "force-dynamic";

/**
 * CSV export of the catalog (admin only). `?template=1` returns just the header + two example
 * rows to use as an import template.
 */
export async function GET(req: Request) {
  if (!(await adminOrNull())) return new NextResponse("Unauthorized", { status: 401 });
  const template = new URL(req.url).searchParams.get("template") === "1";
  const products = await getRepositories().products.listAll({ includeHidden: true });
  const rows = (
    template
      ? [
          products.find((p) => p.category !== "cosmetics"),
          products.find((p) => p.category === "cosmetics"),
        ].filter((p) => p !== undefined)
      : products
  ).map((p) => {
    const row = productToCsvRow(p);
    if (template) {
      row[0] = `${row[0]}-example`;
      row[3] = `${row[3]}-EX`;
    }
    return row;
  });
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(`﻿${toCsv([...PRODUCT_CSV_COLUMNS], rows)}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${template ? "product-import-template" : `products-${date}`}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
