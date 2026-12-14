import "server-only";
import type { z } from "zod";
import { buildVariants, slugify } from "@/lib/catalog/variants";
import { formToProductInput, type ProductFormPayload } from "@/lib/admin/product-form";
import { productInputSchema, type Product } from "@/lib/schemas/product";
import type { AdminUser } from "../auth/admin";
import { productImageFileId } from "../files";
import { getRepositories } from "../repositories";
import { ConflictError, type Repositories } from "../repositories/types";

export type SaveProductResult =
  | { ok: true; product: Product }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

type Deps = { repos?: Repositories; now?: Date };

/** Zod issues → { "colors.0.hex": "Invalid…" } for the editor. */
function toFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    out[key] ??= issue.message;
  }
  return out;
}

const fileIdsOf = (p: Pick<Product, "images">) =>
  p.images
    .flatMap((i) => [productImageFileId(i.src), productImageFileId(i.thumbSrc)])
    .filter((x): x is string => !!x);

/** Delete uploaded image files that no product references any more. */
async function deleteOrphanedImages(repos: Repositories, candidates: string[]) {
  if (!candidates.length) return;
  const stillUsed = new Set(
    (await repos.products.listAll({ includeHidden: true })).flatMap(fileIdsOf),
  );
  await Promise.all(
    [...new Set(candidates)]
      .filter((id) => !stillUsed.has(id))
      .map((id) => repos.files.delete("product-images", id).catch(() => {})),
  );
}

export async function saveProduct(
  admin: AdminUser,
  id: string | null,
  form: ProductFormPayload,
  deps: Deps = {},
): Promise<SaveProductResult> {
  const repos = deps.repos ?? getRepositories();
  const now = (deps.now ?? new Date()).toISOString();
  const existing = id ? await repos.products.getById(id, { includeHidden: true }) : null;
  if (id && !existing) return { ok: false, message: "Product not found.", fieldErrors: {} };

  const parsed = productInputSchema.safeParse(
    formToProductInput(form, { publishedAt: existing?.publishedAt ?? now, contentUpdatedAt: now }),
  );
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please fix the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  // Slug + SKU must be unique across ALL products (including hidden ones).
  const all = await repos.products.listAll({ includeHidden: true });
  const others = all.filter((p) => p.id !== id);
  const fieldErrors: Record<string, string> = {};
  if (others.some((p) => p.slug === parsed.data.slug))
    fieldErrors.slug = "Another product already uses this URL slug.";
  if (others.some((p) => p.sku === parsed.data.sku))
    fieldErrors.sku = "Another product already uses this SKU.";
  const otherSkus = new Set(others.flatMap((p) => p.variants.map((v) => v.sku)));
  if (parsed.data.variants.some((v) => otherSkus.has(v.sku)))
    fieldErrors.sku ??= "A variant SKU clashes with another product — change the base SKU.";
  if (Object.keys(fieldErrors).length)
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors };

  let product: Product;
  try {
    product = existing
      ? await repos.products.update(existing.id, parsed.data)
      : await repos.products.create(parsed.data);
  } catch (e) {
    if (e instanceof ConflictError) return { ok: false, message: e.message, fieldErrors: {} };
    throw e;
  }

  if (existing) {
    const kept = new Set(fileIdsOf(product));
    await deleteOrphanedImages(
      repos,
      fileIdsOf(existing).filter((f) => !kept.has(f)),
    );
  }
  await repos.auditLog.append({
    adminId: admin.id,
    action: existing ? "update_product" : "create_product",
    entity: "product",
    entityId: product.id,
    after: { slug: product.slug, sku: product.sku, isVisible: product.isVisible },
  });
  return { ok: true, product };
}

function uniqueValue(base: string, taken: Set<string>, sep: string): string {
  let candidate = base;
  for (let n = 2; taken.has(candidate); n++) candidate = `${base}${sep}${n}`;
  return candidate;
}

/** Copy as a HIDDEN draft with zero stock, a new slug and a new base SKU. Images are shared. */
export async function duplicateProduct(
  admin: AdminUser,
  id: string,
  deps: Deps = {},
): Promise<Product | null> {
  const repos = deps.repos ?? getRepositories();
  const src = await repos.products.getById(id, { includeHidden: true });
  if (!src) return null;
  const all = await repos.products.listAll({ includeHidden: true });
  const slug = uniqueValue(slugify(`${src.slug}-copy`), new Set(all.map((p) => p.slug)), "-");
  const sku = uniqueValue(`${src.sku}-C`.slice(0, 56), new Set(all.map((p) => p.sku)), "");
  const now = (deps.now ?? new Date()).toISOString();
  const { id: _id, ...rest } = src;
  const copy = await repos.products.create({
    ...rest,
    name: `${src.name} (Copy)`.slice(0, 120),
    slug,
    sku,
    isVisible: false,
    isFeatured: false,
    isBestSeller: false,
    variants: buildVariants({
      baseSku: sku,
      isCosmetic: src.category === "cosmetics",
      sizes: src.sizes,
      colorSlugs: src.colors.map((c) => c.slug),
      shadeSlugs: src.shades.map((s) => s.slug),
      stockFor: () => 0,
    }),
    publishedAt: now,
    contentUpdatedAt: now,
  });
  await repos.auditLog.append({
    adminId: admin.id,
    action: "duplicate_product",
    entity: "product",
    entityId: copy.id,
    before: { from: src.id },
  });
  return copy;
}

export async function setProductVisibility(
  admin: AdminUser,
  id: string,
  visible: boolean,
  deps: Deps = {},
) {
  const repos = deps.repos ?? getRepositories();
  const p = await repos.products.update(id, { isVisible: visible });
  await repos.auditLog.append({
    adminId: admin.id,
    action: visible ? "show_product" : "hide_product",
    entity: "product",
    entityId: id,
  });
  return p;
}

export async function deleteProduct(
  admin: AdminUser,
  id: string,
  deps: Deps = {},
): Promise<boolean> {
  const repos = deps.repos ?? getRepositories();
  const p = await repos.products.getById(id, { includeHidden: true });
  if (!p) return false;
  await repos.products.delete(id);
  await deleteOrphanedImages(repos, fileIdsOf(p));
  await repos.auditLog.append({
    adminId: admin.id,
    action: "delete_product",
    entity: "product",
    entityId: id,
    before: { slug: p.slug, sku: p.sku, name: p.name },
  });
  return true;
}
