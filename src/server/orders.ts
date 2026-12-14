import "server-only";
import { isPlaceholder, siteConfig } from "@/config/site";
import { detectImageType, EXTENSION_FOR, MAX_UPLOAD_BYTES } from "@/lib/image-validation";
import { formatOrderId, orderCounterKey } from "@/lib/order-id";
import { COUPON_REJECTION_MESSAGES, computeTotals } from "@/lib/pricing";
import type { CheckoutInput, Order, OrderItem, StatusHistoryEntry } from "@/lib/schemas/order";
import { findVariant, sellingPrice, mainImage } from "@/lib/schemas/product";
import { buildWaMeUrl } from "@/lib/whatsapp";
import { buildOrderRequestMessage, buildPaymentConfirmationMessage } from "@/lib/whatsapp-message";
import { getRepositories } from "./repositories";
import { ConflictError, type Repositories } from "./repositories/types";
import { hashPhone, safeEqual } from "./security/crypto";

/**
 * Order use-cases. The server is the only source of truth for prices, stock and totals:
 * client input supplies product/variant references and quantities only.
 */

export type OrderErrorCode =
  | "unavailable"
  | "out_of_stock"
  | "coupon_invalid"
  | "not_found"
  | "already_verified"
  | "utr_used"
  | "invalid_file";

export type OrderResult<T> =
  { ok: true; value: T } | { ok: false; code: OrderErrorCode; message: string };

const fail = <T>(code: OrderErrorCode, message: string): OrderResult<T> => ({
  ok: false,
  code,
  message,
});

type Deps = { repos?: Repositories; now?: Date };

/** Merge duplicate lines (same variant) so stock checks see the real quantity. */
function mergeLines(items: CheckoutInput["items"]) {
  const map = new Map<string, CheckoutInput["items"][number]>();
  for (const l of items) {
    const key = `${l.productId}::${l.variantSku}`;
    const prev = map.get(key);
    map.set(key, prev ? { ...prev, qty: prev.qty + l.qty } : { ...l });
  }
  return [...map.values()];
}

export async function createOrder(
  input: CheckoutInput,
  deps: Deps = {},
): Promise<OrderResult<Order>> {
  const repos = deps.repos ?? getRepositories();
  const now = deps.now ?? new Date();
  const lines = mergeLines(input.items);

  const products = new Map(
    (await repos.products.getByIds(lines.map((l) => l.productId))).map((p) => [p.id, p]),
  );
  const items: OrderItem[] = [];
  for (const l of lines) {
    const p = products.get(l.productId);
    const v = p && findVariant(p, l.variantSku);
    if (!p || !p.isVisible || !v) {
      return fail(
        "unavailable",
        "An item in your cart is no longer available. Please review your cart.",
      );
    }
    if (v.stock < l.qty) {
      return fail(
        "out_of_stock",
        v.stock <= 0
          ? `${p.name} is out of stock in the option you chose. Please update your cart.`
          : `Only ${v.stock} of ${p.name} left in the option you chose. Please update your cart.`,
      );
    }
    const unit = sellingPrice(p);
    const img =
      p.images.find((i) => i.color && (i.color === v.color || i.color === v.shade)) ?? mainImage(p);
    items.push({
      productId: p.id,
      slug: p.slug,
      name: p.name,
      category: p.category,
      sku: v.sku,
      size: v.size,
      color: p.colors.find((c) => c.slug === v.color)?.name,
      shade: p.shades.find((s) => s.slug === v.shade)?.name,
      qty: l.qty,
      unitPricePaise: unit,
      lineTotalPaise: unit * l.qty,
      image: img?.thumbSrc,
    });
  }

  const coupon = input.couponCode ? await repos.coupons.getByCode(input.couponCode) : null;
  const totals = computeTotals(items, { coupon, couponCode: input.couponCode, now });
  if (totals.coupon && !totals.coupon.ok) {
    return fail("coupon_invalid", COUPON_REJECTION_MESSAGES[totals.coupon.reason]);
  }

  const history: StatusHistoryEntry[] = [
    { status: "pending_payment", at: now.toISOString(), by: "customer" },
  ];
  const base = {
    status: "pending_payment" as const,
    customer: input.customer,
    phoneHash: hashPhone(input.customer.phone),
    items,
    subtotalPaise: totals.subtotalPaise,
    discountPaise: totals.discountPaise,
    shippingPaise: totals.shippingPaise,
    totalPaise: totals.totalPaise,
    couponCode: totals.coupon?.ok ? totals.coupon.code : undefined,
    statusHistory: history,
  };

  // Atomic daily counter → VBR-YYYYMMDD-###. The unique index on orderId is a second guard.
  for (let attempt = 0; attempt < 3; attempt++) {
    const seq = await repos.counters.next(orderCounterKey(now));
    try {
      return {
        ok: true,
        value: await repos.orders.create({ ...base, orderId: formatOrderId(seq, now) }),
      };
    } catch (e) {
      if (!(e instanceof ConflictError)) throw e;
    }
  }
  throw new Error("Could not allocate a unique order ID");
}

export type PaymentScreenshot = { data: Uint8Array; filename: string };

export async function submitPayment(
  orderId: string,
  utr: string,
  screenshot: PaymentScreenshot | undefined,
  deps: Deps = {},
): Promise<OrderResult<{ order: Order; whatsappUrl: string | null; message: string }>> {
  const repos = deps.repos ?? getRepositories();
  const now = deps.now ?? new Date();
  const order = await repos.orders.getByOrderId(orderId);
  if (!order) return fail("not_found", "We couldn't find this order.");
  if (order.status !== "pending_payment" && order.status !== "payment_submitted") {
    return fail("already_verified", "This order's payment has already been processed.");
  }

  const existing = await repos.orders.findByUtr(utr);
  if (existing && existing.id !== order.id) {
    return fail(
      "utr_used",
      "This UTR is already linked to another order. Please check the number in your UPI app.",
    );
  }

  let screenshotFileId = order.screenshotFileId;
  if (screenshot) {
    if (screenshot.data.byteLength > MAX_UPLOAD_BYTES)
      return fail("invalid_file", "Screenshot must be 5 MB or smaller.");
    const type = detectImageType(screenshot.data);
    if (!type) return fail("invalid_file", "Screenshot must be a JPG, PNG or WEBP image.");
    const newId = await repos.files.put("payment-screenshots", {
      data: screenshot.data,
      filename: `${order.orderId}-payment.${EXTENSION_FOR[type]}`,
      mimeType: type,
    });
    if (screenshotFileId) await repos.files.delete("payment-screenshots", screenshotFileId);
    screenshotFileId = newId;
  }

  const history: StatusHistoryEntry[] = [
    ...order.statusHistory,
    {
      status: "payment_submitted",
      at: now.toISOString(),
      by: "customer",
      note: order.status === "payment_submitted" ? `UTR updated to ${utr}` : `UTR ${utr}`,
    },
  ];
  let updated: Order;
  try {
    updated = await repos.orders.update(order.id, {
      status: "payment_submitted",
      utr,
      screenshotFileId,
      paymentSubmittedAt: now.toISOString(),
      statusHistory: history,
    });
  } catch (e) {
    if (e instanceof ConflictError) return fail("utr_used", e.message);
    throw e;
  }

  const message = buildPaymentConfirmationMessage(updated, utr, now, siteConfig.name);
  const whatsappUrl = isPlaceholder(siteConfig.contact.whatsappNumber)
    ? null
    : buildWaMeUrl(siteConfig.contact.whatsappNumber, message);
  return { ok: true, value: { order: updated, whatsappUrl, message } };
}

/** Order ID + phone must BOTH match; returns exactly that one order or null. */
export async function lookupOrder(
  orderId: string,
  phone10: string,
  deps: Deps = {},
): Promise<Order | null> {
  const repos = deps.repos ?? getRepositories();
  const order = await repos.orders.getByOrderId(orderId);
  if (!order) {
    hashPhone(phone10); // keep timing similar whether or not the order exists
    return null;
  }
  return safeEqual(order.phoneHash, hashPhone(phone10)) ? order : null;
}

export async function getOrderForCustomer(orderId: string, deps: Deps = {}): Promise<Order | null> {
  return (deps.repos ?? getRepositories()).orders.getByOrderId(orderId);
}

/** What a customer may see — no internal IDs, hashes or file IDs. */
export type CustomerOrderView = Omit<
  Order,
  "id" | "phoneHash" | "screenshotFileId" | "receiptFileId" | "pgMerchantOrderId"
> & {
  hasScreenshot: boolean;
  hasReceipt: boolean;
};

export function toCustomerView(order: Order): CustomerOrderView {
  const {
    id: _id,
    phoneHash: _ph,
    pgMerchantOrderId: _pg,
    screenshotFileId,
    receiptFileId,
    ...rest
  } = order;
  return { ...rest, hasScreenshot: Boolean(screenshotFileId), hasReceipt: Boolean(receiptFileId) };
}

/**
 * Re-build the WhatsApp confirmation link for an order that already has a UTR (manual UPI), or
 * the acknowledgement for an order paid online via PhonePe (UTR or PhonePe transaction ID).
 */
export function whatsappConfirmationFor(
  order: Order,
): { url: string | null; message: string } | null {
  const online = order.paymentMethod === "phonepe";
  const ref = online ? (order.utr ?? order.pgTransactionId) : order.utr;
  if (!ref) return null;
  const message = buildPaymentConfirmationMessage(
    order,
    ref,
    new Date((online ? order.paidAt : order.paymentSubmittedAt) ?? order.updatedAt),
    siteConfig.name,
    online ? "confirmed" : "verify",
  );
  return {
    message,
    url: isPlaceholder(siteConfig.contact.whatsappNumber)
      ? null
      : buildWaMeUrl(siteConfig.contact.whatsappNumber, message),
  };
}

/** WhatsApp ordering: the "here is my order" message + wa.me link for an order. */
export function whatsappOrderRequestFor(order: Order): { url: string | null; message: string } {
  const message = buildOrderRequestMessage(order, siteConfig.name);
  return {
    message,
    url: isPlaceholder(siteConfig.contact.whatsappNumber)
      ? null
      : buildWaMeUrl(siteConfig.contact.whatsappNumber, message),
  };
}
