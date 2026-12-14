import { paginate } from "@/lib/catalog/query";
import type { AuditLogEntry, Coupon, Inquiry, Review } from "@/lib/schemas/misc";
import { ORDER_STATUSES, type Order, type OrderStatus } from "@/lib/schemas/order";
import type { Product } from "@/lib/schemas/product";
import { seedCoupons, seedReviews } from "@/seed/misc";
import { seedProducts } from "@/seed/products";
import { ConflictError, NotFoundError, type Repositories, type StoredFile } from "./types";

/**
 * In-memory adapter backed by seed fixtures. State lives on globalThis so it survives
 * dev hot-reloads, but it is per-process and NOT persistent — dev/tests/CI only.
 */
type Store = {
  products: Map<string, Product>;
  orders: Map<string, Order>;
  counters: Map<string, number>;
  coupons: Map<string, Coupon>;
  inquiries: Map<string, Inquiry>;
  reviews: Map<string, Review>;
  auditLog: AuditLogEntry[];
  files: Map<string, StoredFile>;
  seq: number;
};

const g = globalThis as typeof globalThis & { __vbrMemoryStore?: Store };

function freshStore(): Store {
  return {
    products: new Map(seedProducts.map((p) => [p.id, structuredClone(p)])),
    orders: new Map(),
    counters: new Map(),
    coupons: new Map(seedCoupons.map((c) => [c.id, structuredClone(c)])),
    inquiries: new Map(),
    reviews: new Map(seedReviews.map((r) => [r.id, structuredClone(r)])),
    auditLog: [],
    files: new Map(),
    seq: 0,
  };
}

function store(): Store {
  g.__vbrMemoryStore ??= freshStore();
  return g.__vbrMemoryStore;
}

/** Test helper: reset to pristine seed data. */
export function resetMemoryStore(): void {
  g.__vbrMemoryStore = freshStore();
}

const clone = <T>(v: T): T => structuredClone(v);
const now = () => new Date().toISOString();
const newId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}${(++store().seq).toString(36)}`;

function mustGet<T>(map: Map<string, T>, id: string, entity: string): T {
  const v = map.get(id);
  if (!v) throw new NotFoundError(entity, id);
  return v;
}

export function createMemoryRepositories(): Repositories {
  return {
    async ping() {
      return true;
    },

    files: {
      async put(bucket, file) {
        const id = newId("file");
        store().files.set(`${bucket}/${id}`, { ...file, data: new Uint8Array(file.data) });
        return id;
      },
      async get(bucket, fileId) {
        const f = store().files.get(`${bucket}/${fileId}`);
        return f ? { ...f, data: new Uint8Array(f.data) } : null;
      },
      async delete(bucket, fileId) {
        store().files.delete(`${bucket}/${fileId}`);
      },
    },

    products: {
      async listAll(opts = {}) {
        return [...store().products.values()]
          .filter(
            (p) =>
              (opts.includeHidden || p.isVisible) &&
              (!opts.category || p.category === opts.category),
          )
          .map(clone);
      },
      async getBySlug(slug, opts = {}) {
        const p = [...store().products.values()].find((x) => x.slug === slug);
        return p && (opts.includeHidden || p.isVisible) ? clone(p) : null;
      },
      async getById(id, opts = {}) {
        const p = store().products.get(id);
        return p && (opts.includeHidden || p.isVisible) ? clone(p) : null;
      },
      async getByIds(ids) {
        return ids
          .map((id) => store().products.get(id))
          .filter((p): p is Product => !!p)
          .map(clone);
      },
      async create(input) {
        if ([...store().products.values()].some((p) => p.slug === input.slug)) {
          throw new ConflictError(`Slug already exists: ${input.slug}`);
        }
        const p: Product = { ...clone(input), id: newId("prod") };
        store().products.set(p.id, p);
        return clone(p);
      },
      async update(id, patch) {
        const existing = mustGet(store().products, id, "Product");
        if (
          patch.slug &&
          patch.slug !== existing.slug &&
          [...store().products.values()].some((p) => p.slug === patch.slug)
        ) {
          throw new ConflictError(`Slug already exists: ${patch.slug}`);
        }
        const updated = { ...existing, ...clone(patch), id };
        store().products.set(id, updated);
        return clone(updated);
      },
      async delete(id) {
        store().products.delete(id);
      },
      async adjustStock(adjustments) {
        // Validate all first so the operation is all-or-nothing.
        const s = store();
        for (const a of adjustments) {
          const p = mustGet(s.products, a.productId, "Product");
          const v = p.variants.find((x) => x.sku === a.sku);
          if (!v) throw new NotFoundError("Variant", a.sku);
          if (v.stock + a.delta < 0) throw new ConflictError(`Insufficient stock for ${a.sku}`);
        }
        for (const a of adjustments) {
          const v = s.products.get(a.productId)!.variants.find((x) => x.sku === a.sku)!;
          v.stock += a.delta;
        }
      },
    },

    orders: {
      async create(input) {
        const s = store();
        if ([...s.orders.values()].some((o) => o.orderId === input.orderId)) {
          throw new ConflictError(`Order ID already exists: ${input.orderId}`);
        }
        const ts = now();
        const order: Order = { ...clone(input), id: newId("ord"), createdAt: ts, updatedAt: ts };
        s.orders.set(order.id, order);
        return clone(order);
      },
      async getById(id) {
        const o = store().orders.get(id);
        return o ? clone(o) : null;
      },
      async getByOrderId(orderId) {
        const o = [...store().orders.values()].find((x) => x.orderId === orderId);
        return o ? clone(o) : null;
      },
      async findByUtr(utr) {
        const o = [...store().orders.values()].find((x) => x.utr === utr);
        return o ? clone(o) : null;
      },
      async update(id, patch) {
        const s = store();
        const existing = mustGet(s.orders, id, "Order");
        if (patch.utr && [...s.orders.values()].some((o) => o.id !== id && o.utr === patch.utr)) {
          throw new ConflictError("This UTR is already attached to another order");
        }
        const updated: Order = { ...existing, ...clone(patch), id, updatedAt: now() };
        s.orders.set(id, updated);
        return clone(updated);
      },
      async list(q = {}) {
        const items = [...store().orders.values()]
          .filter(
            (o) =>
              (!q.status || o.status === q.status) &&
              (!q.from || o.createdAt >= q.from.toISOString()) &&
              (!q.to || o.createdAt <= q.to.toISOString()) &&
              (!q.orderIdPrefix || o.orderId.startsWith(q.orderIdPrefix)) &&
              (!q.phoneHash || o.phoneHash === q.phoneHash),
          )
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map(clone);
        return paginate(items, q.page, q.pageSize ?? 25);
      },
      async countByStatus(since) {
        const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<
          OrderStatus,
          number
        >;
        for (const o of store().orders.values()) {
          if (!since || o.createdAt >= since.toISOString()) counts[o.status]++;
        }
        return counts;
      },
    },

    counters: {
      async next(key) {
        const s = store();
        const value = (s.counters.get(key) ?? 0) + 1;
        s.counters.set(key, value);
        return value;
      },
    },

    coupons: {
      async getByCode(code) {
        const c = [...store().coupons.values()].find((x) => x.code === code.toUpperCase());
        return c ? clone(c) : null;
      },
      async list() {
        return [...store().coupons.values()].map(clone);
      },
      async create(input) {
        if ([...store().coupons.values()].some((c) => c.code === input.code)) {
          throw new ConflictError(`Coupon code already exists: ${input.code}`);
        }
        const c: Coupon = { ...clone(input), id: newId("cpn") };
        store().coupons.set(c.id, c);
        return clone(c);
      },
      async update(id, patch) {
        const updated = { ...mustGet(store().coupons, id, "Coupon"), ...clone(patch), id };
        store().coupons.set(id, updated);
        return clone(updated);
      },
      async delete(id) {
        store().coupons.delete(id);
      },
      async incrementUsage(id) {
        const c = mustGet(store().coupons, id, "Coupon");
        if (c.usageLimit !== undefined && c.usedCount >= c.usageLimit) {
          throw new ConflictError("Coupon usage limit reached");
        }
        c.usedCount++;
      },
    },

    inquiries: {
      async create(input) {
        const i: Inquiry = { ...clone(input), id: newId("inq"), createdAt: now() };
        store().inquiries.set(i.id, i);
        return clone(i);
      },
      async list(q = {}) {
        const items = [...store().inquiries.values()]
          .filter((i) => !q.status || i.status === q.status)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map(clone);
        return paginate(items, q.page, q.pageSize ?? 25);
      },
      async update(id, patch) {
        const updated = { ...mustGet(store().inquiries, id, "Inquiry"), ...clone(patch), id };
        store().inquiries.set(id, updated);
        return clone(updated);
      },
    },

    reviews: {
      async listByProduct(productId, opts = {}) {
        return [...store().reviews.values()]
          .filter((r) => r.productId === productId && (!opts.approvedOnly || r.isApproved))
          .sort((a, b) => b.reviewDate.localeCompare(a.reviewDate))
          .map(clone);
      },
      async listRecent(limit, opts = {}) {
        return [...store().reviews.values()]
          .filter((r) => !opts.approvedOnly || r.isApproved)
          .sort((a, b) => b.reviewDate.localeCompare(a.reviewDate))
          .slice(0, limit)
          .map(clone);
      },
      async create(input) {
        const r: Review = { ...clone(input), id: newId("rev") };
        store().reviews.set(r.id, r);
        return clone(r);
      },
      async update(id, patch) {
        const updated = { ...mustGet(store().reviews, id, "Review"), ...clone(patch), id };
        store().reviews.set(id, updated);
        return clone(updated);
      },
    },

    auditLog: {
      async append(entry) {
        const e: AuditLogEntry = { ...clone(entry), id: newId("log"), createdAt: now() };
        store().auditLog.push(e);
        return clone(e);
      },
      async list(q = {}) {
        return store()
          .auditLog.filter(
            (e) =>
              (!q.entity || e.entity === q.entity) && (!q.entityId || e.entityId === q.entityId),
          )
          .slice(-(q.limit ?? 100))
          .reverse()
          .map(clone);
      },
    },
  };
}
