import type { Page } from "@/lib/schemas/common";
import type { AuditLogEntry, Coupon, Inquiry, Review } from "@/lib/schemas/misc";
import type { Order, OrderStatus } from "@/lib/schemas/order";
import type { Category, Product } from "@/lib/schemas/product";

/**
 * Persistence contracts. Two adapters implement them:
 *  - memory   (src/server/repositories/memory.ts)   — seed fixtures; dev, tests, CI
 *  - appwrite (src/server/repositories/appwrite/*)  — production
 * Business rules (pricing, status transitions, permissions) live in services, NOT here.
 */

export class NotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} not found: ${id}`);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export type ProductInput = Omit<Product, "id">;
export type StockAdjustment = { productId: string; sku: string; delta: number };

export interface ProductRepository {
  /** Candidate set for catalog queries (filter/sort/paginate happens in lib/catalog/query). */
  listAll(opts?: { category?: Category; includeHidden?: boolean }): Promise<Product[]>;
  getBySlug(slug: string, opts?: { includeHidden?: boolean }): Promise<Product | null>;
  getById(id: string, opts?: { includeHidden?: boolean }): Promise<Product | null>;
  getByIds(ids: readonly string[]): Promise<Product[]>;
  create(input: ProductInput): Promise<Product>;
  update(id: string, patch: Partial<ProductInput>): Promise<Product>;
  delete(id: string): Promise<void>;
  /** Apply per-variant stock deltas. Throws ConflictError if any variant would go below 0. */
  adjustStock(adjustments: readonly StockAdjustment[]): Promise<void>;
}

export type NewOrder = Omit<Order, "id" | "createdAt" | "updatedAt">;
export type OrderListQuery = {
  status?: OrderStatus;
  from?: Date;
  to?: Date;
  /** Exact/prefix Order ID match. */
  orderIdPrefix?: string;
  phoneHash?: string;
  page?: number;
  pageSize?: number;
};

export interface OrderRepository {
  create(order: NewOrder): Promise<Order>;
  getById(id: string): Promise<Order | null>;
  getByOrderId(orderId: string): Promise<Order | null>;
  findByUtr(utr: string): Promise<Order | null>;
  update(id: string, patch: Partial<NewOrder>): Promise<Order>;
  list(query?: OrderListQuery): Promise<Page<Order>>;
  /** Count of orders by status created on/after `since` (dashboard). */
  countByStatus(since?: Date): Promise<Record<OrderStatus, number>>;
}

export interface CounterRepository {
  /** Atomically increment the named counter and return the NEW value (first call → 1). */
  next(key: string): Promise<number>;
}

export type CouponInput = Omit<Coupon, "id">;
export interface CouponRepository {
  getByCode(code: string): Promise<Coupon | null>;
  list(): Promise<Coupon[]>;
  create(input: CouponInput): Promise<Coupon>;
  update(id: string, patch: Partial<CouponInput>): Promise<Coupon>;
  delete(id: string): Promise<void>;
  /** Atomic +1 on usedCount; throws ConflictError if the usage limit would be exceeded. */
  incrementUsage(id: string): Promise<void>;
}

export type NewInquiry = Omit<Inquiry, "id" | "createdAt">;
export interface InquiryRepository {
  create(input: NewInquiry): Promise<Inquiry>;
  list(query?: {
    status?: Inquiry["status"];
    page?: number;
    pageSize?: number;
  }): Promise<Page<Inquiry>>;
  update(id: string, patch: Partial<NewInquiry>): Promise<Inquiry>;
}

export interface ReviewRepository {
  listByProduct(productId: string, opts?: { approvedOnly?: boolean }): Promise<Review[]>;
  listRecent(limit: number, opts?: { approvedOnly?: boolean }): Promise<Review[]>;
  create(input: Omit<Review, "id">): Promise<Review>;
  update(id: string, patch: Partial<Omit<Review, "id">>): Promise<Review>;
}

export interface AuditLogRepository {
  append(entry: Omit<AuditLogEntry, "id" | "createdAt">): Promise<AuditLogEntry>;
  list(query?: {
    entity?: AuditLogEntry["entity"];
    entityId?: string;
    limit?: number;
  }): Promise<AuditLogEntry[]>;
}

export type FileBucket = "payment-screenshots" | "receipts" | "product-images";
export type StoredFile = { data: Uint8Array; filename: string; mimeType: string };

export interface FileRepository {
  /** Store a file and return its ID. */
  put(bucket: FileBucket, file: StoredFile): Promise<string>;
  get(bucket: FileBucket, fileId: string): Promise<StoredFile | null>;
  delete(bucket: FileBucket, fileId: string): Promise<void>;
}

export interface Repositories {
  files: FileRepository;
  products: ProductRepository;
  orders: OrderRepository;
  counters: CounterRepository;
  coupons: CouponRepository;
  inquiries: InquiryRepository;
  reviews: ReviewRepository;
  auditLog: AuditLogRepository;
  /** Lightweight connectivity check for /api/health. */
  ping(): Promise<boolean>;
}
