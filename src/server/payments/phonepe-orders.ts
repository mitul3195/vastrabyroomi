import "server-only";
import { siteConfig } from "@/config/site";
import { formatINR } from "@/lib/format";
import { isValidOrderId } from "@/lib/order-id";
import type { Order } from "@/lib/schemas/order";
import { applyAdminAction } from "../admin/orders";
import { getRepositories } from "../repositories";
import type { Repositories } from "../repositories/types";
import {
  createPayment,
  getOrderStatus,
  MERCHANT_ORDER_ID_RE,
  type PhonePeDeps,
  type PhonePeState,
} from "./phonepe";

/**
 * PhonePe ↔ order use-cases.
 *
 *  start: customer clicks "Pay" → new PhonePe attempt (`<orderId>_<suffix>`) → checkout URL.
 *  sync:  return redirect, webhook or the order page's poll → ask PhonePe for the REAL status →
 *         if COMPLETED and the amount matches the order total, mark the order paid (same code path
 *         as the admin "Mark paid": stock, coupon usage, receipt, history, audit log).
 *
 * Marking paid happens at most once per order: `counters.next("pg-paid:<orderId>")` is atomic in
 * both adapters, so a webhook and a return redirect arriving together can't double-decrement stock.
 */
export const PHONEPE_ACTOR = { id: "system:phonepe" } as const;

type Deps = {
  repos?: Repositories;
  now?: Date;
  phonepe?: PhonePeDeps;
  onCatalogChange?: () => void;
};

export function merchantOrderIdFor(orderId: string, now: Date): string {
  return `${orderId}_${now.getTime().toString(36)}`;
}

/** Our Order ID from a PhonePe merchantOrderId, or null if it isn't one of ours. */
export function orderIdFromMerchantOrderId(merchantOrderId: string): string | null {
  if (!MERCHANT_ORDER_ID_RE.test(merchantOrderId)) return null;
  const orderId = merchantOrderId.split("_")[0] ?? "";
  return isValidOrderId(orderId) ? orderId : null;
}

export function phonePeReturnUrl(orderId: string): string {
  return `${siteConfig.url}/api/payments/phonepe/return?order=${encodeURIComponent(orderId)}`;
}

export type StartResult =
  | { ok: true; checkoutUrl: string }
  | { ok: false; code: "not_found" | "not_payable" | "gateway_error"; message: string };

export async function startPhonePePayment(orderId: string, deps: Deps = {}): Promise<StartResult> {
  const repos = deps.repos ?? getRepositories();
  const now = deps.now ?? new Date();
  const order = await repos.orders.getByOrderId(orderId);
  if (!order) return { ok: false, code: "not_found", message: "Order not found." };
  if (order.status !== "pending_payment") {
    return {
      ok: false,
      code: "not_payable",
      message:
        order.status === "payment_submitted"
          ? "You've already submitted a UPI payment for this order — we're verifying it."
          : "This order doesn't need payment.",
    };
  }

  const merchantOrderId = merchantOrderIdFor(order.orderId, now);
  try {
    const { checkoutUrl } = await createPayment(
      {
        merchantOrderId,
        amountPaise: order.totalPaise,
        redirectUrl: phonePeReturnUrl(order.orderId),
        expireAfterSec: 1200,
        phone: order.customer.phone,
        note: `${siteConfig.name} ${order.orderId}`,
      },
      deps.phonepe,
    );
    await repos.orders.update(order.id, { pgMerchantOrderId: merchantOrderId });
    return { ok: true, checkoutUrl };
  } catch (e) {
    console.error("[phonepe] create payment failed:", e instanceof Error ? e.message : e);
    return {
      ok: false,
      code: "gateway_error",
      message:
        "We couldn't start the online payment right now. Please try again, or pay to our UPI ID below.",
    };
  }
}

export type SyncResult = {
  /** PhonePe's state for this attempt, or null if PhonePe doesn't know it / it isn't ours. */
  gatewayState: PhonePeState | null;
  order: Order | null;
  /** True only on the call that actually marked the order paid. */
  markedPaid: boolean;
};

/**
 * Reconcile one PhonePe attempt with our order. Safe to call any number of times, from anywhere
 * (webhook, return redirect, polling) — it only acts on PhonePe's own status API.
 */
export async function syncPhonePePayment(
  merchantOrderId: string,
  deps: Deps = {},
): Promise<SyncResult> {
  const repos = deps.repos ?? getRepositories();
  const orderId = orderIdFromMerchantOrderId(merchantOrderId);
  const order = orderId ? await repos.orders.getByOrderId(orderId) : null;
  if (!order) return { gatewayState: null, order: null, markedPaid: false };

  const status = await getOrderStatus(merchantOrderId, deps.phonepe);
  if (!status) return { gatewayState: null, order, markedPaid: false };
  if (status.state !== "COMPLETED") return { gatewayState: status.state, order, markedPaid: false };

  // Already paid (or later) — nothing to do (e.g. the webhook arrived after the redirect).
  if (order.status !== "pending_payment" && order.status !== "payment_submitted") {
    return { gatewayState: status.state, order, markedPaid: false };
  }

  if (status.amountPaise !== order.totalPaise) {
    // Never auto-confirm a mismatched amount; leave it for the admin and record why.
    console.error(
      `[phonepe] amount mismatch for ${order.orderId}: paid ${status.amountPaise}, expected ${order.totalPaise}`,
    );
    await repos.auditLog.append({
      adminId: PHONEPE_ACTOR.id,
      action: "gateway_amount_mismatch",
      entity: "order",
      entityId: order.orderId,
      after: {
        merchantOrderId,
        paidPaise: status.amountPaise,
        expectedPaise: order.totalPaise,
        transactionId: status.transactionId,
      },
    });
    return { gatewayState: status.state, order, markedPaid: false };
  }

  // Atomic claim: only the first caller proceeds.
  if ((await repos.counters.next(`pg-paid:${order.orderId}`)) !== 1) {
    return {
      gatewayState: status.state,
      order: await repos.orders.getByOrderId(order.orderId),
      markedPaid: false,
    };
  }

  // Keep the customer's UPI reference as the UTR when it's a 12-digit UTR not used elsewhere.
  const utr =
    !order.utr &&
    status.utr &&
    /^\d{12}$/.test(status.utr) &&
    !(await repos.orders.findByUtr(status.utr))
      ? status.utr
      : undefined;
  const ref = status.utr ?? status.transactionId;

  const result = await applyAdminAction(
    PHONEPE_ACTOR,
    order.id,
    {
      type: "mark_paid",
      gateway: {
        note: `Paid ${formatINR(status.amountPaise)} via PhonePe UPI${ref ? ` (ref ${ref})` : ""} — confirmed automatically`,
        patch: {
          paymentMethod: "phonepe",
          pgMerchantOrderId: merchantOrderId,
          ...(status.transactionId ? { pgTransactionId: status.transactionId } : {}),
          ...(utr ? { utr } : {}),
        },
      },
    },
    { repos, now: deps.now, onCatalogChange: deps.onCatalogChange },
  );
  if (!result.ok) {
    console.error(`[phonepe] could not mark ${order.orderId} paid: ${result.message}`);
    return { gatewayState: status.state, order, markedPaid: false };
  }
  for (const w of result.warnings) console.warn(`[phonepe] ${order.orderId}: ${w}`);
  return { gatewayState: status.state, order: result.order, markedPaid: true };
}

/** Reconcile the order's latest PhonePe attempt (return redirect / order-page polling). */
export async function syncLatestPhonePeAttempt(
  orderId: string,
  deps: Deps = {},
): Promise<SyncResult> {
  const repos = deps.repos ?? getRepositories();
  const order = await repos.orders.getByOrderId(orderId);
  if (!order?.pgMerchantOrderId) return { gatewayState: null, order, markedPaid: false };
  return syncPhonePePayment(order.pgMerchantOrderId, { ...deps, repos });
}
