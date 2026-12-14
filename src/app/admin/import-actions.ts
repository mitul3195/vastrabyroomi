"use server";

import { revalidatePath, updateTag } from "next/cache";
import { importProductsCsv, type ImportResult } from "@/server/admin/product-import";
import { requireAdmin } from "@/server/auth/admin";
import { CATALOG_TAGS } from "@/server/catalog";

export async function importProductsAction(
  csvText: string,
  dryRun: boolean,
): Promise<ImportResult> {
  const admin = await requireAdmin();
  const result = await importProductsCsv(admin, String(csvText ?? ""), { dryRun });
  if (!dryRun && result.created + result.updated > 0) {
    updateTag(CATALOG_TAGS.products);
    revalidatePath("/[locale]", "layout");
    revalidatePath("/admin/products");
  }
  return result;
}
