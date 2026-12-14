import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Copy, Trash2 } from "lucide-react";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { ProductEditor } from "@/components/admin/product-editor";
import { productToForm } from "@/lib/admin/product-form";
import { requireAdmin } from "@/server/auth/admin";
import { getRepositories } from "@/server/repositories";
import { deleteProductAction, duplicateProductAction } from "../../../product-actions";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({
  params,
  searchParams,
}: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const product = await getRepositories().products.getById(id, { includeHidden: true });
  if (!product) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/admin/products"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden /> All products
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold text-primary">{product.name}</h1>
        <div className="flex gap-2">
          <form action={duplicateProductAction}>
            <input type="hidden" name="id" value={product.id} />
            <ConfirmSubmit
              message="Duplicate this product? The copy is created hidden with zero stock."
              variant="outline"
              size="sm"
            >
              <Copy className="size-4" aria-hidden /> Duplicate
            </ConfirmSubmit>
          </form>
          <form action={deleteProductAction}>
            <input type="hidden" name="id" value={product.id} />
            <ConfirmSubmit
              message={`Permanently delete “${product.name}”? This cannot be undone. Past orders keep their own copy of the item. Consider hiding it instead.`}
              variant="destructive"
              size="sm"
            >
              <Trash2 className="size-4" aria-hidden /> Delete
            </ConfirmSubmit>
          </form>
        </div>
      </div>
      {(sp.created === "1" || sp.duplicated === "1") && (
        <p
          role="status"
          className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-900"
        >
          {sp.created === "1"
            ? "Product created."
            : "Copy created — it is hidden with zero stock until you edit it."}
        </p>
      )}
      <ProductEditor
        id={product.id}
        initial={productToForm(product)}
        viewUrl={product.isVisible ? `/product/${product.slug}` : undefined}
      />
    </div>
  );
}
