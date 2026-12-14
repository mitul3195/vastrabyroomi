import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Package,
  Plus,
  Search,
  Star,
  Upload,
  XCircle,
} from "lucide-react";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Chip, EmptyState, FilterTabs, PageHeader, table } from "@/components/admin/ui";
import { inputClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { categories } from "@/config/site";
import { formatINR } from "@/lib/format";
import { LOW_STOCK_THRESHOLD, mainImage, sellingPrice, totalStock } from "@/lib/schemas/product";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/server/auth/admin";
import { getRepositories } from "@/server/repositories";
import { duplicateProductAction, toggleVisibilityAction } from "../../product-actions";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const cat = typeof sp.category === "string" ? sp.category : "";
  const all = await getRepositories().products.listAll({ includeHidden: true });
  const products = all
    .filter(
      (p) =>
        (!cat || p.category === cat) &&
        (!q || `${p.name} ${p.sku} ${p.slug}`.toLowerCase().includes(q)),
    )
    .sort((a, b) => b.contentUpdatedAt.localeCompare(a.contentUpdatedAt));

  const visible = all.filter((p) => p.isVisible).length;
  const outOfStock = all.filter((p) => totalStock(p) === 0).length;
  const href = (category: string) => {
    const u = new URLSearchParams();
    if (category) u.set("category", category);
    if (q) u.set("q", q);
    const s = u.toString();
    return `/admin/products${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalog"
        title="Products"
        description="Add and edit kurtis, kurta sets, short kurtas and cosmetics — photos, sizes, prices and stock."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/admin/products/import">
                <Upload className="size-4" aria-hidden /> Import CSV
              </Link>
            </Button>
            <Button asChild>
              <Link href="/admin/products/new">
                <Plus className="size-4" aria-hidden /> Add product
              </Link>
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap gap-2" aria-label="Catalog summary">
        <Chip tone="neutral">
          <Package className="size-3.5" aria-hidden /> {all.length} products
        </Chip>
        <Chip tone="green">
          <CheckCircle2 className="size-3.5" aria-hidden /> {visible} visible
        </Chip>
        <Chip tone="neutral">
          <EyeOff className="size-3.5" aria-hidden /> {all.length - visible} hidden
        </Chip>
        {outOfStock > 0 && (
          <Chip tone="red">
            <XCircle className="size-3.5" aria-hidden /> {outOfStock} out of stock
          </Chip>
        )}
      </div>

      {sp.deleted === "1" && (
        <p
          role="status"
          className="rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900"
        >
          Product deleted.
        </p>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <FilterTabs
          label="Category"
          tabs={[
            {
              href: href(""),
              label: "All",
              count: all.length,
              active: !cat,
            },
            ...categories.map((c) => ({
              href: href(c.slug),
              label: c.name,
              count: all.filter((p) => p.category === c.slug).length,
              active: cat === c.slug,
            })),
          ]}
        />
        <form method="get" role="search" className="relative lg:w-72">
          {cat && <input type="hidden" name="category" value={cat} />}
          <label htmlFor="p-q" className="sr-only">
            Search products
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            id="p-q"
            name="q"
            defaultValue={q}
            placeholder="Search name, SKU or slug"
            className={`${inputClass} h-11 pl-9`}
          />
        </form>
      </div>

      {products.length === 0 ? (
        <EmptyState
          icon={Package}
          title={all.length ? "No products match" : "No products yet"}
          text={
            all.length
              ? "Try another category or search."
              : "Add your first product with photos, sizes and prices."
          }
          action={
            <Button asChild>
              <Link href="/admin/products/new">
                <Plus className="size-4" aria-hidden /> Add product
              </Link>
            </Button>
          }
        />
      ) : (
        <div className={table.wrap}>
          <table className={table.table}>
            <caption className="sr-only">Products</caption>
            <thead className={table.thead}>
              <tr>
                <th scope="col" className={table.th}>
                  Product
                </th>
                <th scope="col" className={cn(table.th, "hidden md:table-cell")}>
                  Category
                </th>
                <th scope="col" className={cn(table.th, "text-right")}>
                  Price
                </th>
                <th scope="col" className={cn(table.th, "text-right")}>
                  Stock
                </th>
                <th scope="col" className={table.th}>
                  Status
                </th>
                <th scope="col" className={table.th}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {products.map((p) => {
                const img = mainImage(p);
                const stock = totalStock(p);
                const tags = [
                  p.isFeatured && "Featured",
                  p.isNew && "New",
                  p.isBestSeller && "Bestseller",
                ].filter(Boolean) as string[];
                return (
                  <tr key={p.id} className={table.row}>
                    <th scope="row" className={cn(table.td, "text-left font-normal")}>
                      <div className="flex items-center gap-3">
                        <div className="relative h-16 w-12 shrink-0 overflow-hidden rounded-lg border bg-muted">
                          {img && (
                            <Image
                              src={img.thumbSrc}
                              alt=""
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/admin/products/${p.id}`}
                            className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                          >
                            {p.name}
                          </Link>
                          <span className="block font-mono text-xs text-muted-foreground">
                            {p.sku}
                          </span>
                          {tags.length > 0 && (
                            <span className="mt-1 flex flex-wrap gap-1">
                              {tags.map((t) => (
                                <span
                                  key={t}
                                  className="inline-flex items-center gap-1 rounded-full bg-gold/20 px-2 py-0.5 text-[0.7rem] font-medium text-gold-text"
                                >
                                  <Star className="size-3" aria-hidden /> {t}
                                </span>
                              ))}
                            </span>
                          )}
                        </div>
                      </div>
                    </th>
                    <td className={cn(table.td, "hidden text-muted-foreground md:table-cell")}>
                      {categories.find((c) => c.slug === p.category)?.name}
                    </td>
                    <td className={cn(table.td, "text-right tabular-nums")}>
                      <span className="font-semibold">{formatINR(sellingPrice(p))}</span>
                      {p.salePaise !== undefined && (
                        <s className="block text-xs text-muted-foreground">
                          {formatINR(p.pricePaise)}
                        </s>
                      )}
                    </td>
                    <td className={cn(table.td, "text-right")}>
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums",
                          stock === 0
                            ? "bg-red-100 text-red-800"
                            : stock <= LOW_STOCK_THRESHOLD
                              ? "bg-amber-100 text-amber-900"
                              : "bg-secondary text-foreground",
                        )}
                      >
                        {stock === 0 ? "Sold out" : stock}
                      </span>
                    </td>
                    <td className={table.td}>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
                          p.isVisible
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-secondary text-muted-foreground",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "size-1.5 rounded-full",
                            p.isVisible ? "bg-emerald-600" : "bg-muted-foreground",
                          )}
                        />
                        {p.isVisible ? "Visible" : "Hidden"}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex justify-end gap-1">
                        <form action={toggleVisibilityAction}>
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="visible" value={p.isVisible ? "0" : "1"} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon"
                            aria-label={`${p.isVisible ? "Hide" : "Show"} ${p.name}`}
                            title={p.isVisible ? "Hide from store" : "Show in store"}
                          >
                            {p.isVisible ? (
                              <EyeOff className="size-4" aria-hidden />
                            ) : (
                              <Eye className="size-4" aria-hidden />
                            )}
                          </Button>
                        </form>
                        <form action={duplicateProductAction}>
                          <input type="hidden" name="id" value={p.id} />
                          <ConfirmSubmit
                            message={`Duplicate “${p.name}”? The copy is created hidden with zero stock.`}
                            variant="ghost"
                            size="icon"
                            aria-label={`Duplicate ${p.name}`}
                            title="Duplicate"
                          >
                            <Copy className="size-4" aria-hidden />
                          </ConfirmSubmit>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
