import "server-only";
import { AppwriteException, ID, Query } from "node-appwrite";
import { InputFile } from "node-appwrite/file";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/schemas/order";
import type { Product } from "@/lib/schemas/product";
import { createAdminClient, type AdminClient } from "../appwrite/client";
import {
  nullify,
  orderToRow,
  productToRow,
  rowToAuditLog,
  rowToCoupon,
  rowToInquiry,
  rowToOrder,
  rowToProduct,
  rowToReview,
  toStoredImages,
  type Row,
} from "../appwrite/mappers";
import { filePermissions, productRowPermissions, TABLES } from "../appwrite/schema";
import { ConflictError, NotFoundError, type Repositories } from "./types";

const isCode = (e: unknown, code: number) => e instanceof AppwriteException && e.code === code;

async function nullOn404<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    if (isCode(e, 404)) return null;
    throw e;
  }
}

async function conflictOn409<T>(p: Promise<T>, message: string): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (isCode(e, 409)) throw new ConflictError(message);
    throw e;
  }
}

function pageOf<T>(items: T[], total: number, page: number, pageSize: number) {
  return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export function createAppwriteRepositories(aw: AdminClient = createAdminClient()): Repositories {
  const { tables, databaseId: db, adminTeamId, files } = aw;

  const list = async (tableId: string, queries: string[]) =>
    tables.listRows({ databaseId: db, tableId, queries }) as unknown as Promise<{
      rows: Row[];
      total: number;
    }>;

  /** Fetch every row matching `queries` using cursor pagination. */
  async function listEvery(tableId: string, queries: string[]): Promise<Row[]> {
    const out: Row[] = [];
    let cursor: string | undefined;
    for (;;) {
      const res = await list(tableId, [
        ...queries,
        Query.limit(100),
        ...(cursor ? [Query.cursorAfter(cursor)] : []),
      ]);
      out.push(...res.rows);
      if (res.rows.length < 100) return out;
      cursor = res.rows.at(-1)!.$id;
    }
  }

  const getRow = (tableId: string, rowId: string) =>
    nullOn404(tables.getRow({ databaseId: db, tableId, rowId }) as unknown as Promise<Row>);

  const toProducts = (rows: Row[]) =>
    rows.map((r) => rowToProduct(r, files)).filter((p): p is Product => !!p);

  async function writeProduct(
    id: string,
    p: Omit<Product, "id">,
    create: boolean,
  ): Promise<Product> {
    const data = productToRow(p, toStoredImages(p.images));
    const permissions = productRowPermissions(p.isVisible, adminTeamId);
    const row = (await conflictOn409(
      create
        ? tables.createRow({
            databaseId: db,
            tableId: TABLES.products,
            rowId: id,
            data,
            permissions,
          })
        : tables.updateRow({
            databaseId: db,
            tableId: TABLES.products,
            rowId: id,
            data,
            permissions,
          }),
      `Slug or SKU already exists: ${p.slug} / ${p.sku}`,
    )) as unknown as Row;
    const product = rowToProduct(row, files);
    if (!product) throw new Error(`Product ${id} failed validation after write`);
    return product;
  }

  const repos: Repositories = {
    async ping() {
      try {
        await list(TABLES.counters, [Query.limit(1)]);
        return true;
      } catch {
        return false;
      }
    },

    // All logical buckets share one physical bucket (`aw.bucketId`); access is per file.
    files: {
      async put(bucket, file) {
        const created = await aw.storage.createFile({
          bucketId: aw.bucketId,
          fileId: ID.unique(),
          file: InputFile.fromBuffer(Buffer.from(file.data), file.filename),
          permissions: filePermissions(bucket),
        });
        return created.$id;
      },
      async get(_bucket, fileId) {
        const meta = await nullOn404(aw.storage.getFile({ bucketId: aw.bucketId, fileId }));
        if (!meta) return null;
        const buf = await aw.storage.getFileDownload({ bucketId: aw.bucketId, fileId });
        return { data: new Uint8Array(buf), filename: meta.name, mimeType: meta.mimeType };
      },
      async delete(_bucket, fileId) {
        await nullOn404(aw.storage.deleteFile({ bucketId: aw.bucketId, fileId }));
      },
    },

    products: {
      async listAll(opts = {}) {
        const q: string[] = [];
        if (!opts.includeHidden) q.push(Query.equal("isVisible", true));
        if (opts.category) q.push(Query.equal("category", opts.category));
        return toProducts(await listEvery(TABLES.products, q));
      },
      async getBySlug(slug, opts = {}) {
        const q = [Query.equal("slug", slug), Query.limit(1)];
        if (!opts.includeHidden) q.push(Query.equal("isVisible", true));
        const row = (await list(TABLES.products, q)).rows[0];
        return row ? rowToProduct(row, files) : null;
      },
      async getById(id, opts = {}) {
        const row = await getRow(TABLES.products, id);
        const p = row ? rowToProduct(row, files) : null;
        return p && (opts.includeHidden || p.isVisible) ? p : null;
      },
      async getByIds(ids) {
        if (!ids.length) return [];
        return toProducts(
          await listEvery(TABLES.products, [Query.equal("$id", [...new Set(ids)])]),
        );
      },
      async create(input) {
        return writeProduct(ID.unique(), input, true);
      },
      async update(id, patch) {
        const existing = await repos.products.getById(id, { includeHidden: true });
        if (!existing) throw new NotFoundError("Product", id);
        const { id: _id, ...rest } = { ...existing, ...patch };
        return writeProduct(id, rest, false);
      },
      async delete(id) {
        await nullOn404(tables.deleteRow({ databaseId: db, tableId: TABLES.products, rowId: id }));
      },
      async adjustStock(adjustments) {
        // Read-modify-write per product. Stock changes are admin-driven (mark paid / cancel), so
        // contention is low; validation of ALL products happens before any write.
        const byProduct = Map.groupBy(adjustments, (a) => a.productId);
        const updated: Product[] = [];
        for (const [productId, adj] of byProduct) {
          const p = await repos.products.getById(productId, { includeHidden: true });
          if (!p) throw new NotFoundError("Product", productId);
          for (const a of adj) {
            const v = p.variants.find((x) => x.sku === a.sku);
            if (!v) throw new NotFoundError("Variant", a.sku);
            v.stock += a.delta;
            if (v.stock < 0) throw new ConflictError(`Insufficient stock for ${a.sku}`);
          }
          updated.push(p);
        }
        for (const p of updated) {
          const { id, ...rest } = p;
          await writeProduct(id, rest, false);
        }
      },
    },

    orders: {
      async create(order) {
        const row = await conflictOn409(
          tables.createRow({
            databaseId: db,
            tableId: TABLES.orders,
            rowId: ID.unique(),
            data: orderToRow(order),
          }),
          `Order ID or UTR already exists: ${order.orderId}`,
        );
        return rowToOrder(row as unknown as Row);
      },
      async getById(id) {
        const row = await getRow(TABLES.orders, id);
        return row ? rowToOrder(row) : null;
      },
      async getByOrderId(orderId) {
        const row = (await list(TABLES.orders, [Query.equal("orderId", orderId), Query.limit(1)]))
          .rows[0];
        return row ? rowToOrder(row) : null;
      },
      async findByUtr(utr) {
        const row = (await list(TABLES.orders, [Query.equal("utr", utr), Query.limit(1)])).rows[0];
        return row ? rowToOrder(row) : null;
      },
      async update(id, patch) {
        const row = await conflictOn409(
          tables.updateRow({
            databaseId: db,
            tableId: TABLES.orders,
            rowId: id,
            data: orderToRow(patch),
          }),
          "This UTR is already attached to another order",
        );
        return rowToOrder(row as unknown as Row);
      },
      async list(q = {}) {
        const page = Math.max(1, q.page ?? 1);
        const pageSize = q.pageSize ?? 25;
        const queries = [
          Query.orderDesc("$createdAt"),
          Query.limit(pageSize),
          Query.offset((page - 1) * pageSize),
        ];
        if (q.status) queries.push(Query.equal("status", q.status));
        if (q.from) queries.push(Query.greaterThanEqual("$createdAt", q.from.toISOString()));
        if (q.to) queries.push(Query.lessThanEqual("$createdAt", q.to.toISOString()));
        if (q.orderIdPrefix) queries.push(Query.startsWith("orderId", q.orderIdPrefix));
        if (q.phoneHash) queries.push(Query.equal("phoneHash", q.phoneHash));
        const res = await list(TABLES.orders, queries);
        return pageOf(res.rows.map(rowToOrder), res.total, page, pageSize);
      },
      async countByStatus(since) {
        const entries = await Promise.all(
          ORDER_STATUSES.map(async (status) => {
            const queries = [Query.equal("status", status), Query.limit(1)];
            if (since) queries.push(Query.greaterThanEqual("$createdAt", since.toISOString()));
            return [status, (await list(TABLES.orders, queries)).total] as const;
          }),
        );
        return Object.fromEntries(entries) as Record<OrderStatus, number>;
      },
    },

    counters: {
      async next(key) {
        // Atomic server-side increment; create the row on first use of the day.
        for (let attempt = 0; attempt < 5; attempt++) {
          try {
            const row = (await tables.incrementRowColumn({
              databaseId: db,
              tableId: TABLES.counters,
              rowId: key,
              column: "value",
              value: 1,
            })) as unknown as Row;
            return Number(row.value);
          } catch (e) {
            if (!isCode(e, 404)) throw e;
            try {
              await tables.createRow({
                databaseId: db,
                tableId: TABLES.counters,
                rowId: key,
                data: { value: 1 },
              });
              return 1;
            } catch (createErr) {
              if (!isCode(createErr, 409)) throw createErr; // someone else created it — retry increment
            }
          }
        }
        throw new Error(`Could not increment counter ${key}`);
      },
    },

    coupons: {
      async getByCode(code) {
        const row = (
          await list(TABLES.coupons, [Query.equal("code", code.toUpperCase()), Query.limit(1)])
        ).rows[0];
        return row ? rowToCoupon(row) : null;
      },
      async list() {
        return (await listEvery(TABLES.coupons, [])).map(rowToCoupon);
      },
      async create(input) {
        const row = await conflictOn409(
          tables.createRow({
            databaseId: db,
            tableId: TABLES.coupons,
            rowId: ID.unique(),
            data: nullify(input),
          }),
          `Coupon code already exists: ${input.code}`,
        );
        return rowToCoupon(row as unknown as Row);
      },
      async update(id, patch) {
        const row = await tables.updateRow({
          databaseId: db,
          tableId: TABLES.coupons,
          rowId: id,
          data: nullify(patch),
        });
        return rowToCoupon(row as unknown as Row);
      },
      async delete(id) {
        await nullOn404(tables.deleteRow({ databaseId: db, tableId: TABLES.coupons, rowId: id }));
      },
      async incrementUsage(id) {
        const row = await getRow(TABLES.coupons, id);
        if (!row) throw new NotFoundError("Coupon", id);
        const coupon = rowToCoupon(row);
        if (coupon.usageLimit !== undefined && coupon.usedCount >= coupon.usageLimit) {
          throw new ConflictError("Coupon usage limit reached");
        }
        try {
          await tables.incrementRowColumn({
            databaseId: db,
            tableId: TABLES.coupons,
            rowId: id,
            column: "usedCount",
            value: 1,
            max: coupon.usageLimit ?? null,
          });
        } catch (e) {
          if (e instanceof AppwriteException && e.code >= 400 && e.code < 500) {
            throw new ConflictError("Coupon usage limit reached");
          }
          throw e;
        }
      },
    },

    inquiries: {
      async create(input) {
        const row = await tables.createRow({
          databaseId: db,
          tableId: TABLES.inquiries,
          rowId: ID.unique(),
          data: nullify(input),
        });
        return rowToInquiry(row as unknown as Row);
      },
      async list(q = {}) {
        const page = Math.max(1, q.page ?? 1);
        const pageSize = q.pageSize ?? 25;
        const queries = [
          Query.orderDesc("$createdAt"),
          Query.limit(pageSize),
          Query.offset((page - 1) * pageSize),
        ];
        if (q.status) queries.push(Query.equal("status", q.status));
        const res = await list(TABLES.inquiries, queries);
        return pageOf(res.rows.map(rowToInquiry), res.total, page, pageSize);
      },
      async update(id, patch) {
        const row = await tables.updateRow({
          databaseId: db,
          tableId: TABLES.inquiries,
          rowId: id,
          data: nullify(patch),
        });
        return rowToInquiry(row as unknown as Row);
      },
    },

    reviews: {
      async listByProduct(productId, opts = {}) {
        const q = [Query.equal("productId", productId), Query.orderDesc("reviewDate")];
        if (opts.approvedOnly) q.push(Query.equal("isApproved", true));
        return (await listEvery(TABLES.reviews, q)).map(rowToReview);
      },
      async listRecent(limit, opts = {}) {
        const q = [Query.orderDesc("reviewDate"), Query.limit(limit)];
        if (opts.approvedOnly) q.push(Query.equal("isApproved", true));
        return (await list(TABLES.reviews, q)).rows.map(rowToReview);
      },
      async create(input) {
        const row = await tables.createRow({
          databaseId: db,
          tableId: TABLES.reviews,
          rowId: ID.unique(),
          data: nullify(input),
        });
        return rowToReview(row as unknown as Row);
      },
      async update(id, patch) {
        const row = await tables.updateRow({
          databaseId: db,
          tableId: TABLES.reviews,
          rowId: id,
          data: nullify(patch),
        });
        return rowToReview(row as unknown as Row);
      },
    },

    auditLog: {
      async append(entry) {
        const row = await tables.createRow({
          databaseId: db,
          tableId: TABLES.auditLog,
          rowId: ID.unique(),
          data: {
            adminId: entry.adminId,
            action: entry.action,
            entity: entry.entity,
            entityId: entry.entityId,
            before: entry.before === undefined ? null : JSON.stringify(entry.before),
            after: entry.after === undefined ? null : JSON.stringify(entry.after),
          },
        });
        return rowToAuditLog(row as unknown as Row);
      },
      async list(q = {}) {
        const queries = [Query.orderDesc("$createdAt"), Query.limit(q.limit ?? 100)];
        if (q.entity) queries.push(Query.equal("entity", q.entity));
        if (q.entityId) queries.push(Query.equal("entityId", q.entityId));
        return (await list(TABLES.auditLog, queries)).rows.map(rowToAuditLog);
      },
    },
  };
  return repos;
}
