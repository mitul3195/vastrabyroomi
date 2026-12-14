/**
 * Row <-> domain mapping for Appwrite. Pure functions (no `server-only`) so the seed script can
 * reuse them. JSON columns are parsed and validated with Zod; invalid product rows are skipped
 * (logged) instead of breaking the whole catalog.
 */
import { z } from "zod";
import {
  auditLogEntrySchema,
  couponSchema,
  inquirySchema,
  reviewSchema,
  type AuditLogEntry,
  type Coupon,
  type Inquiry,
  type Review,
} from "@/lib/schemas/misc";
import { orderSchema, type Order } from "@/lib/schemas/order";
import {
  productSchema,
  sellingPrice,
  totalStock,
  type Product,
  type ProductImage,
} from "@/lib/schemas/product";

export type Row = Record<string, unknown> & { $id: string; $createdAt: string; $updatedAt: string };

const json = <T>(value: unknown, fallback: T): T => {
  if (typeof value !== "string" || value === "") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

/** Appwrite returns null for empty optional columns; domain types use undefined. */
function opt<T>(v: T | null | undefined): T | undefined {
  return v === null ? undefined : v;
}

/** How images are stored in the `images` JSON column. */
export const storedImageSchema = z.object({
  /** Stable image ID when there is no fileId (local/seed images). */
  id: z.string().optional(),
  fileId: z.string().optional(),
  thumbId: z.string().optional(),
  /** Local path fallback (seed/dev) when no fileId exists. */
  src: z.string().optional(),
  thumbSrc: z.string().optional(),
  alt: z.string(),
  color: z.string().optional(),
  isMain: z.boolean().default(false),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type StoredImage = z.infer<typeof storedImageSchema>;

/** `bucketId` is the single physical storage bucket (see `storageBucket` in schema.ts). */
export type FileUrlContext = { endpoint: string; projectId: string; bucketId: string };

export function fileViewUrl(ctx: FileUrlContext, fileId: string): string {
  return `${ctx.endpoint.replace(/\/+$/, "")}/storage/buckets/${ctx.bucketId}/files/${fileId}/view?project=${encodeURIComponent(ctx.projectId)}`;
}

function resolveImage(ctx: FileUrlContext, s: StoredImage, i: number): ProductImage {
  const src = s.fileId ? fileViewUrl(ctx, s.fileId) : (s.src ?? "");
  const thumbSrc = s.thumbId
    ? fileViewUrl(ctx, s.thumbId)
    : (s.thumbSrc ?? src);
  return {
    id: s.fileId ?? s.id ?? `img-${i}`,
    src,
    thumbSrc,
    alt: s.alt,
    color: s.color,
    isMain: s.isMain,
    width: s.width,
    height: s.height,
  };
}

export function rowToProduct(row: Row, ctx: FileUrlContext): Product | null {
  const stored = z.array(storedImageSchema).catch([]).parse(json(row.images, []));
  const candidate = {
    id: row.$id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    sku: row.sku,
    pricePaise: row.pricePaise,
    salePaise: opt(row.salePaise),
    shortDescription: row.shortDescription,
    description: row.description,
    fabric: opt(row.fabric),
    fabricComposition: opt(row.fabricComposition),
    careInstructions: json(row.careInstructions, []),
    specs: json(row.specs, []),
    sizes: row.sizes ?? [],
    colors: json(row.colors, []),
    shades: json(row.shades, []),
    ingredients: opt(row.ingredients),
    howToUse: json(row.howToUse, []),
    skinTypes: row.skinTypes ?? [],
    variants: json(row.variants, []),
    images: stored.map((s, i) => resolveImage(ctx, s, i)),
    faqs: json(row.faqs, []),
    tags: row.tags ?? [],
    seoTitle: opt(row.seoTitle),
    metaDescription: opt(row.metaDescription),
    isFeatured: row.isFeatured ?? false,
    isNew: row.isNew ?? false,
    isBestSeller: row.isBestSeller ?? false,
    isVisible: row.isVisible ?? true,
    publishedAt: row.publishedAt,
    contentUpdatedAt: row.contentUpdatedAt,
  };
  const parsed = productSchema.safeParse(candidate);
  if (!parsed.success) {
    console.error(
      `[appwrite] Skipping invalid product row ${row.$id}:`,
      z.prettifyError(parsed.error),
    );
    return null;
  }
  return parsed.data;
}

/** `images` is passed separately because stored images carry file IDs, not resolved URLs. */
export function productToRow(
  p: Omit<Product, "id" | "images">,
  images: StoredImage[],
): Record<string, unknown> {
  return {
    slug: p.slug,
    name: p.name,
    category: p.category,
    sku: p.sku,
    pricePaise: p.pricePaise,
    salePaise: p.salePaise ?? null,
    effectivePricePaise: sellingPrice(p),
    shortDescription: p.shortDescription,
    description: p.description,
    fabric: p.fabric ?? null,
    fabricComposition: p.fabricComposition ?? null,
    sizes: p.sizes,
    colorSlugs: [...p.colors.map((c) => c.slug), ...p.shades.map((s) => s.slug)],
    skinTypes: p.skinTypes,
    tags: p.tags,
    totalStock: totalStock(p),
    ingredients: p.ingredients ?? null,
    colors: JSON.stringify(p.colors),
    shades: JSON.stringify(p.shades),
    variants: JSON.stringify(p.variants),
    images: JSON.stringify(images),
    faqs: JSON.stringify(p.faqs),
    specs: JSON.stringify(p.specs),
    careInstructions: JSON.stringify(p.careInstructions),
    howToUse: JSON.stringify(p.howToUse),
    seoTitle: p.seoTitle ?? null,
    metaDescription: p.metaDescription ?? null,
    isFeatured: p.isFeatured,
    isNew: p.isNew,
    isBestSeller: p.isBestSeller,
    isVisible: p.isVisible,
    publishedAt: p.publishedAt,
    contentUpdatedAt: p.contentUpdatedAt,
  };
}

/** Convert resolved images back to stored form (keeps file IDs when URLs point at our bucket). */
export function toStoredImages(images: ProductImage[]): StoredImage[] {
  const fileIdFrom = (url: string) => /\/files\/([^/]+)\/view/.exec(url)?.[1];
  return images.map((img) => {
    const fileId = fileIdFrom(img.src);
    const thumbId = fileIdFrom(img.thumbSrc);
    return {
      ...(fileId ? { fileId } : { id: img.id, src: img.src }),
      ...(thumbId ? { thumbId } : { thumbSrc: img.thumbSrc }),
      alt: img.alt,
      color: img.color,
      isMain: img.isMain,
      width: img.width,
      height: img.height,
    };
  });
}

// ---------- Orders ----------
export function rowToOrder(row: Row): Order {
  return orderSchema.parse({
    id: row.$id,
    orderId: row.orderId,
    status: row.status,
    customer: json(row.customer, {}),
    phoneHash: row.phoneHash,
    items: json(row.items, []),
    subtotalPaise: row.subtotalPaise,
    discountPaise: row.discountPaise,
    shippingPaise: row.shippingPaise,
    totalPaise: row.totalPaise,
    couponCode: opt(row.couponCode),
    utr: opt(row.utr),
    screenshotFileId: opt(row.screenshotFileId),
    paymentSubmittedAt: opt(row.paymentSubmittedAt),
    paidAt: opt(row.paidAt),
    trackingNumber: opt(row.trackingNumber),
    courier: opt(row.courier),
    receiptFileId: opt(row.receiptFileId),
    estimatedDeliveryAt: opt(row.estimatedDeliveryAt),
    cancelReason: opt(row.cancelReason),
    paymentMethod: opt(row.paymentMethod),
    pgMerchantOrderId: opt(row.pgMerchantOrderId),
    pgTransactionId: opt(row.pgTransactionId),
    statusHistory: json(row.statusHistory, []),
    createdAt: row.$createdAt,
    updatedAt: row.$updatedAt,
  });
}

export function orderToRow(
  o: Partial<Omit<Order, "id" | "createdAt" | "updatedAt">>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (k === "customer" && v) {
      out.customer = JSON.stringify(v);
      out.customerName = (v as Order["customer"]).name;
    } else if (k === "items" || k === "statusHistory") {
      out[k] = JSON.stringify(v);
    } else {
      out[k] = v ?? null;
    }
  }
  return out;
}

// ---------- Small tables ----------
export function rowToCoupon(row: Row): Coupon {
  return couponSchema.parse({
    id: row.$id,
    code: row.code,
    type: row.type,
    value: row.value,
    minOrderPaise: row.minOrderPaise ?? 0,
    maxDiscountPaise: opt(row.maxDiscountPaise),
    expiresAt: opt(row.expiresAt),
    usageLimit: opt(row.usageLimit),
    usedCount: row.usedCount ?? 0,
    isActive: row.isActive ?? true,
    description: opt(row.description),
  });
}

export function rowToInquiry(row: Row): Inquiry {
  return inquirySchema.parse({
    id: row.$id,
    name: row.name,
    phone: row.phone,
    type: row.type,
    message: row.message,
    status: row.status,
    resolvedBy: opt(row.resolvedBy),
    resolvedAt: opt(row.resolvedAt),
    createdAt: row.$createdAt,
  });
}

export function rowToReview(row: Row): Review {
  return reviewSchema.parse({
    id: row.$id,
    productId: row.productId,
    authorName: row.authorName,
    city: opt(row.city),
    rating: row.rating,
    title: opt(row.title),
    body: row.body,
    reviewDate: row.reviewDate,
    isSample: row.isSample ?? false,
    isApproved: row.isApproved ?? false,
    isVerifiedPurchase: row.isVerifiedPurchase ?? false,
  });
}

export function rowToAuditLog(row: Row): AuditLogEntry {
  return auditLogEntrySchema.parse({
    id: row.$id,
    adminId: row.adminId,
    action: row.action,
    entity: row.entity,
    entityId: row.entityId,
    before: json(row.before, undefined),
    after: json(row.after, undefined),
    createdAt: row.$createdAt,
  });
}

/** Replace undefined with null so Appwrite clears optional columns on update. */
export function nullify(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v === undefined ? null : v]));
}
