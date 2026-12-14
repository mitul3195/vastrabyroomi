import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProductEditor } from "@/components/admin/product-editor";
import { emptyProductForm } from "@/lib/admin/product-form";
import { requireAdmin } from "@/server/auth/admin";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireAdmin();
  return (
    <div className="space-y-6">
      <Link
        href="/admin/products"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden /> All products
      </Link>
      <h1 className="text-3xl font-semibold text-primary">New product</h1>
      <ProductEditor id={null} initial={emptyProductForm()} />
    </div>
  );
}
