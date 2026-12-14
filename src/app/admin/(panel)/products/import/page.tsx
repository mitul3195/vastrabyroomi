import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { CsvImport } from "@/components/admin/csv-import";
import { Button } from "@/components/ui/button";
import { PRODUCT_CSV_COLUMNS, PRODUCT_CSV_HELP } from "@/lib/admin/product-csv";
import { requireAdmin } from "@/server/auth/admin";

export const metadata: Metadata = { title: "Import products" };

export default async function ImportProductsPage() {
  await requireAdmin();
  return (
    <div className="max-w-5xl space-y-6">
      <Link
        href="/admin/products"
        className="inline-flex min-h-11 items-center gap-1 text-sm text-primary"
      >
        <ArrowLeft className="size-4" aria-hidden /> All products
      </Link>
      <h1 className="text-3xl font-semibold text-primary">Import products from CSV</h1>
      <p className="text-muted-foreground">
        Create or update many products at once. Rows are matched by <strong>slug</strong>: an
        existing slug updates that product (its images, FAQs and specifications are kept), a new
        slug creates a product. Add photos afterwards in the product editor.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <a href="/api/admin/products/export?template=1" download>
            <Download className="size-4" aria-hidden /> Download template
          </a>
        </Button>
        <Button asChild variant="ghost">
          <a href="/api/admin/products/export" download>
            <Download className="size-4" aria-hidden /> Export all products
          </a>
        </Button>
      </div>

      <CsvImport />

      <details className="rounded-xl border bg-card p-5">
        <summary className="cursor-pointer font-medium">Column reference</summary>
        <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
          {PRODUCT_CSV_COLUMNS.map((c) => (
            <div key={c} className="contents">
              <dt className="font-mono font-medium">{c}</dt>
              <dd className="text-muted-foreground">{PRODUCT_CSV_HELP[c]}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}
