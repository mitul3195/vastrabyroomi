"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { ProductFormPayload } from "@/lib/admin/product-form";
import {
  deleteProduct,
  duplicateProduct,
  saveProduct,
  setProductVisibility,
} from "@/server/admin/products";
import { requireAdmin } from "@/server/auth/admin";
import { CATALOG_TAGS } from "@/server/catalog";

/** Storefront must reflect admin edits immediately (read-your-writes). */
function catalogChanged() {
  updateTag(CATALOG_TAGS.products);
  revalidatePath("/[locale]", "layout");
  revalidatePath("/admin/products");
}

export type SaveProductState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  id?: string;
};

export async function saveProductAction(
  id: string | null,
  form: ProductFormPayload,
): Promise<SaveProductState> {
  const admin = await requireAdmin();
  const result = await saveProduct(admin, id, form);
  if (!result.ok) return { ok: false, message: result.message, fieldErrors: result.fieldErrors };
  catalogChanged();
  return { ok: true, message: id ? "Product saved." : "Product created.", id: result.product.id };
}

export async function duplicateProductAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const copy = await duplicateProduct(admin, String(formData.get("id") ?? ""));
  catalogChanged();
  if (copy) redirect(`/admin/products/${copy.id}?duplicated=1`);
}

export async function toggleVisibilityAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  await setProductVisibility(
    admin,
    String(formData.get("id") ?? ""),
    formData.get("visible") === "1",
  );
  catalogChanged();
}

export async function deleteProductAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  await deleteProduct(admin, String(formData.get("id") ?? ""));
  catalogChanged();
  redirect("/admin/products?deleted=1");
}
