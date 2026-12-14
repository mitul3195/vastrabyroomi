import "server-only";
import { siteConfig } from "@/config/site";
import { addBusinessDays } from "@/lib/dates";
import {
  canTransition,
  ORDER_STATUS_LABELS,
  type Order,
  type OrderStatus,
  type StatusHistoryEntry,
} from "@/lib/schemas/order";
import { getRepositories } from "../repositories";
import { ConflictError, type Repositories, type StockAdjustment } from "../repositories/types";
import type { AdminUser } from "../auth/admin";
import { generateReceiptPdf } from "../receipts/generate";

/**
 * Admin order operations. Every change: checks the allowed transition, appends to the order's
 * statusHistory (timestamp + admin ID) and writes an admin_audit_log entry.
 *
 * Stock is decremented when payment is verified ("paid") — not at checkout — so unpaid orders never
 * lock inventory. Cancelling an order that already reduced stock puts the stock back.
 */
export type AdminAction =
  | {
      type: "mark_paid";
      /**
       * Set only by server code (payment gateway auto-confirmation) — never from a form: the admin
       * server action's zod schema strips these keys.
       */
      gateway?: { note: string; patch: Partial<Order> };
    }
  | { type: "mark_packed" }
  | { type: "mark_shipped"; courier: string; trackingNumber: string }
  | { type: "mark_delivered" }
  | { type: "cancel"; reason: string }
  | { type: "regenerate_receipt" };

export type AdminActionResult =
  { ok: true; order: Order; warnings: string[] } | { ok: false; message: string };

const TARGET: Record<Exclude<AdminAction["type"], "regenerate_receipt">, OrderStatus> = {
  mark_paid: "paid",
  mark_packed: "packed",
  mark_shipped: "shipped",
  mark_delivered: "delivered",
  cancel: "cancelled",
};

const STOCK_REDUCED: OrderStatus[] = ["paid", "packed", "shipped", "delivered"];

type Deps = { repos?: Repositories; now?: Date; onCatalogChange?: () => void };

/**
 * Build stock deltas for an order. When decrementing, clamp at available stock so a verified
 * payment is never blocked by an inventory mistake — shortages are returned as warnings.
 */
async function stockAdjustments(
  repos: Repositories,
  order: Order,
  direction: -1 | 1,
): Promise<{ adjustments: StockAdjustment[]; warnings: string[] }> {
  const products = new Map(
    (await repos.products.getByIds(order.items.map((i) => i.productId))).map((p) => [p.id, p]),
  );
  const adjustments: StockAdjustment[] = [];
  const warnings: string[] = [];
  for (const item of order.items) {
    const v = products.get(item.productId)?.variants.find((x) => x.sku === item.sku);
    if (!v) {
      warnings.push(`${item.name} (${item.sku}) no longer exists — stock not adjusted.`);
      continue;
    }
    if (direction === -1) {
      const take = Math.min(item.qty, Math.max(0, v.stock));
      if (take < item.qty)
        warnings.push(
          `Only ${v.stock} of ${item.sku} in stock for qty ${item.qty} — please check inventory.`,
        );
      if (take > 0) adjustments.push({ productId: item.productId, sku: item.sku, delta: -take });
    } else {
      adjustments.push({ productId: item.productId, sku: item.sku, delta: item.qty });
    }
  }
  return { adjustments, warnings };
}

async function attachReceipt(repos: Repositories, order: Order): Promise<Order> {
  const pdf = await generateReceiptPdf(order);
  const fileId = await repos.files.put("receipts", {
    data: pdf,
    filename: `Receipt-${order.orderId}.pdf`,
    mimeType: "application/pdf",
  });
  if (order.receiptFileId)
    await repos.files.delete("receipts", order.receiptFileId).catch(() => {});
  return repos.orders.update(order.id, { receiptFileId: fileId });
}

/** An admin, or a system actor such as `{ id: "system:phonepe" }` for gateway confirmations. */
export async function applyAdminAction(
  admin: Pick<AdminUser, "id">,
  orderDbId: string,
  action: AdminAction,
  deps: Deps = {},
): Promise<AdminActionResult> {
  const repos = deps.repos ?? getRepositories();
  const now = deps.now ?? new Date();
  const order = await repos.orders.getById(orderDbId);
  if (!order) return { ok: false, message: "Order not found." };

  if (action.type === "regenerate_receipt") {
    if (!STOCK_REDUCED.includes(order.status))
      return { ok: false, message: "Receipts exist only for paid orders." };
    const updated = await attachReceipt(repos, order);
    await repos.auditLog.append({
      adminId: admin.id,
      action: "regenerate_receipt",
      entity: "order",
      entityId: order.orderId,
    });
    return { ok: true, order: updated, warnings: [] };
  }

  const to = TARGET[action.type];
  if (!canTransition(order.status, to)) {
    return {
      ok: false,
      message: `Can't change status from “${ORDER_STATUS_LABELS[order.status]}” to “${ORDER_STATUS_LABELS[to]}”.`,
    };
  }

  const warnings: string[] = [];
  const patch: Partial<Order> = { status: to };
  let note: string | undefined;

  if (action.type === "mark_paid") {
    const { adjustments, warnings: w } = await stockAdjustments(repos, order, -1);
    warnings.push(...w);
    if (adjustments.length) {
      await repos.products.adjustStock(adjustments);
      deps.onCatalogChange?.();
    }
    if (order.couponCode) {
      const coupon = await repos.coupons.getByCode(order.couponCode);
      if (coupon) {
        try {
          await repos.coupons.incrementUsage(coupon.id);
        } catch (e) {
          if (!(e instanceof ConflictError)) throw e;
          warnings.push(
            `Coupon ${order.couponCode} has passed its usage limit (honoured for this order).`,
          );
        }
      }
    }
    patch.paidAt = now.toISOString();
    patch.estimatedDeliveryAt = addBusinessDays(
      now,
      siteConfig.policies.dispatchDays.max + siteConfig.policies.deliveryDays.max,
    );
    if (action.gateway) {
      Object.assign(patch, action.gateway.patch, { status: to });
      note = action.gateway.note;
    } else {
      patch.paymentMethod = order.paymentMethod ?? "upi_manual";
      note = order.utr ? `Payment verified (UTR ${order.utr})` : "Payment verified";
    }
  }

  if (action.type === "mark_shipped") {
    const courier = action.courier.trim();
    const tracking = action.trackingNumber.trim();
    if (!courier || !tracking)
      return { ok: false, message: "Courier and tracking number are required." };
    patch.courier = courier.slice(0, 64);
    patch.trackingNumber = tracking.slice(0, 64);
    note = `${patch.courier} · ${patch.trackingNumber}`;
  }

  if (action.type === "cancel") {
    const reason = action.reason.trim();
    if (reason.length < 3) return { ok: false, message: "Please give a reason for cancelling." };
    patch.cancelReason = reason.slice(0, 500);
    note = patch.cancelReason;
    if (STOCK_REDUCED.includes(order.status)) {
      const { adjustments } = await stockAdjustments(repos, order, 1);
      if (adjustments.length) {
        await repos.products.adjustStock(adjustments);
        deps.onCatalogChange?.();
      }
      warnings.push("Stock was restored. Remember to refund the customer's UPI payment.");
    }
  }

  const entry: StatusHistoryEntry = {
    status: to,
    at: now.toISOString(),
    by: admin.id,
    ...(note ? { note } : {}),
  };
  let updated = await repos.orders.update(order.id, {
    ...patch,
    statusHistory: [...order.statusHistory, entry],
  });

  if (action.type === "mark_paid") {
    try {
      updated = await attachReceipt(repos, updated);
    } catch (e) {
      console.error("[receipt] generation failed:", e);
      warnings.push(
        "Payment saved, but the PDF receipt could not be generated — use “Regenerate receipt”.",
      );
    }
  }

  await repos.auditLog.append({
    adminId: admin.id,
    action: action.type,
    entity: "order",
    entityId: order.orderId,
    before: { status: order.status },
    after: { status: to, ...(note ? { note } : {}) },
  });

  return { ok: true, order: updated, warnings };
}
