/**
 * Declarative Appwrite backend definition — the single source used by scripts/setup-appwrite.ts
 * to (re)create the whole backend. Pure data: no `server-only`, safe to import from CLI scripts.
 *
 * Permission model (defence in depth — the Next.js server uses an API key and enforces rules
 * itself, so these mainly protect against direct Appwrite API access):
 *  - Nobody but the `admins` team can read orders, inquiries, coupons, screenshots, receipts, logs.
 *  - Products: row-level security; visible products get read("any") on the row.
 *  - Orders & inquiries are created ONLY by the server (validated + rate-limited), never directly by
 *    the public — a public create permission would let anyone bypass server-side price checks.
 */
import { Permission, Role } from "node-appwrite";
import { CATEGORY_SLUGS } from "@/lib/schemas/product";
import { ORDER_STATUSES } from "@/lib/schemas/order";
import { COUPON_TYPES, INQUIRY_TYPES } from "@/lib/schemas/misc";

export const TABLES = {
  products: "products",
  orders: "orders",
  counters: "counters",
  coupons: "coupons",
  inquiries: "inquiries",
  reviews: "reviews",
  auditLog: "admin_audit_log",
} as const;

export const BUCKETS = {
  productImages: "product-images",
  paymentScreenshots: "payment-screenshots",
  receipts: "receipts",
} as const;

export type ColumnDef =
  | {
      key: string;
      type: "varchar";
      size: number;
      required?: boolean;
      default?: string;
      array?: boolean;
    }
  | { key: string; type: "text" | "mediumtext"; required?: boolean; default?: string }
  | {
      key: string;
      type: "integer";
      required?: boolean;
      min?: number;
      max?: number;
      default?: number;
    }
  | { key: string; type: "boolean"; required?: boolean; default?: boolean }
  | { key: string; type: "datetime"; required?: boolean }
  | {
      key: string;
      type: "enum";
      elements: readonly string[];
      required?: boolean;
      default?: string;
      array?: boolean;
    };

export type IndexDef = {
  key: string;
  type: "key" | "unique" | "fulltext";
  columns: string[];
  orders?: ("asc" | "desc")[];
};

export type TableDef = {
  id: string;
  name: string;
  rowSecurity: boolean;
  permissions: (adminTeam: string) => string[];
  columns: ColumnDef[];
  indexes: IndexDef[];
};

const adminAll = (t: string) => [
  Permission.read(Role.team(t)),
  Permission.create(Role.team(t)),
  Permission.update(Role.team(t)),
  Permission.delete(Role.team(t)),
];

/** Row-level permissions. Appwrite rejects `create` on a row (it only applies to tables/buckets). */
export function productRowPermissions(isVisible: boolean, adminTeam: string): string[] {
  return [
    ...(isVisible ? [Permission.read(Role.any())] : []),
    Permission.read(Role.team(adminTeam)),
    Permission.update(Role.team(adminTeam)),
    Permission.delete(Role.team(adminTeam)),
  ];
}

export const tableDefs: TableDef[] = [
  {
    id: TABLES.products,
    name: "Products",
    rowSecurity: true,
    permissions: adminAll,
    columns: [
      { key: "slug", type: "varchar", size: 120, required: true },
      { key: "name", type: "varchar", size: 120, required: true },
      { key: "category", type: "enum", elements: CATEGORY_SLUGS, required: true },
      { key: "sku", type: "varchar", size: 64, required: true },
      { key: "pricePaise", type: "integer", required: true, min: 0 },
      { key: "salePaise", type: "integer", min: 0 },
      /** Denormalised selling price for sorting/filtering in Appwrite queries. */
      { key: "effectivePricePaise", type: "integer", required: true, min: 0 },
      { key: "shortDescription", type: "varchar", size: 300, required: true },
      { key: "description", type: "text", required: true },
      { key: "fabric", type: "varchar", size: 60 },
      { key: "fabricComposition", type: "varchar", size: 200 },
      { key: "sizes", type: "varchar", size: 4, array: true },
      { key: "colorSlugs", type: "varchar", size: 60, array: true },
      { key: "skinTypes", type: "varchar", size: 20, array: true },
      { key: "tags", type: "varchar", size: 40, array: true },
      { key: "totalStock", type: "integer", required: true, min: 0 },
      { key: "ingredients", type: "text" },
      // JSON columns (validated with Zod on read/write)
      { key: "colors", type: "text" },
      { key: "shades", type: "text" },
      { key: "variants", type: "mediumtext", required: true },
      { key: "images", type: "mediumtext" },
      { key: "faqs", type: "mediumtext" },
      { key: "specs", type: "text" },
      { key: "careInstructions", type: "text" },
      { key: "howToUse", type: "text" },
      { key: "seoTitle", type: "varchar", size: 70 },
      { key: "metaDescription", type: "varchar", size: 170 },
      { key: "isFeatured", type: "boolean", default: false },
      { key: "isNew", type: "boolean", default: false },
      { key: "isBestSeller", type: "boolean", default: false },
      { key: "isVisible", type: "boolean", default: true },
      { key: "publishedAt", type: "datetime", required: true },
      { key: "contentUpdatedAt", type: "datetime", required: true },
    ],
    indexes: [
      { key: "uniq_slug", type: "unique", columns: ["slug"] },
      { key: "uniq_sku", type: "unique", columns: ["sku"] },
      { key: "idx_category_visible", type: "key", columns: ["category", "isVisible"] },
      { key: "idx_visible", type: "key", columns: ["isVisible"] },
      { key: "idx_price", type: "key", columns: ["effectivePricePaise"] },
      { key: "ft_name", type: "fulltext", columns: ["name"] },
    ],
  },
  {
    id: TABLES.orders,
    name: "Orders",
    rowSecurity: false,
    permissions: (t) => [Permission.read(Role.team(t)), Permission.update(Role.team(t))],
    columns: [
      { key: "orderId", type: "varchar", size: 32, required: true },
      { key: "status", type: "enum", elements: ORDER_STATUSES, required: true },
      { key: "customerName", type: "varchar", size: 80, required: true },
      { key: "customer", type: "text", required: true },
      { key: "phoneHash", type: "varchar", size: 64, required: true },
      { key: "items", type: "mediumtext", required: true },
      { key: "subtotalPaise", type: "integer", required: true, min: 0 },
      { key: "discountPaise", type: "integer", required: true, min: 0 },
      { key: "shippingPaise", type: "integer", required: true, min: 0 },
      { key: "totalPaise", type: "integer", required: true, min: 0 },
      { key: "couponCode", type: "varchar", size: 32 },
      { key: "utr", type: "varchar", size: 12 },
      { key: "screenshotFileId", type: "varchar", size: 36 },
      { key: "paymentSubmittedAt", type: "datetime" },
      { key: "paidAt", type: "datetime" },
      { key: "trackingNumber", type: "varchar", size: 64 },
      { key: "courier", type: "varchar", size: 64 },
      { key: "receiptFileId", type: "varchar", size: 36 },
      { key: "estimatedDeliveryAt", type: "datetime" },
      { key: "cancelReason", type: "varchar", size: 500 },
      { key: "paymentMethod", type: "varchar", size: 16 },
      { key: "pgMerchantOrderId", type: "varchar", size: 64 },
      { key: "pgTransactionId", type: "varchar", size: 64 },
      { key: "statusHistory", type: "mediumtext", required: true },
    ],
    indexes: [
      { key: "uniq_order_id", type: "unique", columns: ["orderId"] },
      { key: "uniq_utr", type: "unique", columns: ["utr"] },
      {
        key: "idx_status_created",
        type: "key",
        columns: ["status", "$createdAt"],
        orders: ["asc", "desc"],
      },
      { key: "idx_phone_hash", type: "key", columns: ["phoneHash"] },
      { key: "idx_created", type: "key", columns: ["$createdAt"], orders: ["desc"] },
    ],
  },
  {
    id: TABLES.counters,
    name: "Counters",
    rowSecurity: false,
    permissions: () => [],
    columns: [{ key: "value", type: "integer", required: true, min: 0 }],
    indexes: [],
  },
  {
    id: TABLES.coupons,
    name: "Coupons",
    rowSecurity: false,
    permissions: adminAll,
    columns: [
      { key: "code", type: "varchar", size: 32, required: true },
      { key: "type", type: "enum", elements: COUPON_TYPES, required: true },
      { key: "value", type: "integer", required: true, min: 1 },
      { key: "minOrderPaise", type: "integer", min: 0, default: 0 },
      { key: "maxDiscountPaise", type: "integer", min: 0 },
      { key: "expiresAt", type: "datetime" },
      { key: "usageLimit", type: "integer", min: 1 },
      { key: "usedCount", type: "integer", min: 0, default: 0 },
      { key: "isActive", type: "boolean", default: true },
      { key: "description", type: "varchar", size: 200 },
    ],
    indexes: [{ key: "uniq_code", type: "unique", columns: ["code"] }],
  },
  {
    id: TABLES.inquiries,
    name: "Inquiries",
    rowSecurity: false,
    permissions: (t) => [Permission.read(Role.team(t)), Permission.update(Role.team(t))],
    columns: [
      { key: "name", type: "varchar", size: 80, required: true },
      { key: "phone", type: "varchar", size: 16, required: true },
      { key: "type", type: "enum", elements: INQUIRY_TYPES, required: true },
      { key: "message", type: "text", required: true },
      { key: "status", type: "enum", elements: ["open", "resolved"], required: true },
      { key: "resolvedBy", type: "varchar", size: 36 },
      { key: "resolvedAt", type: "datetime" },
    ],
    indexes: [
      {
        key: "idx_status_created",
        type: "key",
        columns: ["status", "$createdAt"],
        orders: ["asc", "desc"],
      },
    ],
  },
  {
    id: TABLES.reviews,
    name: "Reviews",
    rowSecurity: false,
    permissions: adminAll,
    columns: [
      { key: "productId", type: "varchar", size: 36, required: true },
      { key: "authorName", type: "varchar", size: 60, required: true },
      { key: "city", type: "varchar", size: 60 },
      { key: "rating", type: "integer", required: true, min: 1, max: 5 },
      { key: "title", type: "varchar", size: 120 },
      { key: "body", type: "text", required: true },
      { key: "reviewDate", type: "datetime", required: true },
      { key: "isSample", type: "boolean", default: false },
      { key: "isApproved", type: "boolean", default: false },
      { key: "isVerifiedPurchase", type: "boolean", default: false },
    ],
    indexes: [
      { key: "idx_product", type: "key", columns: ["productId", "isApproved"] },
      { key: "idx_date", type: "key", columns: ["reviewDate"], orders: ["desc"] },
    ],
  },
  {
    id: TABLES.auditLog,
    name: "Admin audit log",
    rowSecurity: false,
    permissions: (t) => [Permission.read(Role.team(t))],
    columns: [
      { key: "adminId", type: "varchar", size: 36, required: true },
      { key: "action", type: "varchar", size: 64, required: true },
      { key: "entity", type: "varchar", size: 32, required: true },
      { key: "entityId", type: "varchar", size: 64, required: true },
      { key: "before", type: "mediumtext" },
      { key: "after", type: "mediumtext" },
    ],
    indexes: [
      { key: "idx_entity", type: "key", columns: ["entity", "entityId"] },
      { key: "idx_created", type: "key", columns: ["$createdAt"], orders: ["desc"] },
    ],
  },
];

const FIVE_MB = 5 * 1024 * 1024;

/**
 * ONE physical storage bucket holds every file (Appwrite's free plan allows a single bucket).
 * The logical `BUCKETS` names above are kept for the repository API; the split is done with
 * file-level security instead:
 *  - bucket level: only the admins team can read/create/update/delete;
 *  - file level: product images additionally get read("any") so the storefront can show them.
 * Payment screenshots and receipts get no file permissions, so only admins (and the server's
 * API key) can read them.
 */
export const storageBucket = {
  name: "Vastra files",
  permissions: (t: string) => adminAll(t),
  fileSecurity: true,
  maximumFileSize: FIVE_MB,
  allowedFileExtensions: ["jpg", "jpeg", "png", "webp", "pdf"],
};

export type LogicalBucket = (typeof BUCKETS)[keyof typeof BUCKETS];

/** File-level permissions for a file stored under a logical bucket. */
export function filePermissions(bucket: LogicalBucket): string[] {
  return bucket === BUCKETS.productImages ? [Permission.read(Role.any())] : [];
}
