import { z } from "zod";
import { INDIAN_STATES } from "@/config/india";
import { siteConfig } from "@/config/site";
import { cleanText, indianMobile, isoDate, paise } from "./common";
import { categorySchema, sizeSchema } from "./product";

export const ORDER_STATUSES = [
  "pending_payment", // order saved, customer hasn't submitted payment details yet
  "payment_submitted", // customer submitted UTR (+ screenshot); awaiting admin verification
  "paid", // admin verified payment, receipt issued
  "packed",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

const whatsappOrdering = siteConfig.ordering.mode === "whatsapp";

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  // WhatsApp ordering: the order is placed first, then confirmed and paid for in the chat.
  pending_payment: whatsappOrdering ? "Order received" : "Pending payment",
  payment_submitted: "Payment verification pending",
  paid: whatsappOrdering ? "Confirmed & paid" : "Payment received",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** Allowed status transitions (enforced server-side in Phase 4/5). */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_payment: ["payment_submitted", "paid", "cancelled"],
  payment_submitted: ["paid", "pending_payment", "cancelled"],
  paid: ["packed", "shipped", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export const pincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit pincode");

export const customerSchema = z.object({
  name: cleanText(80, 2, "your full name"),
  phone: indianMobile,
  address: cleanText(300, 10, "your full address (house no., street, area)"),
  pincode: pincodeSchema,
  city: cleanText(60, 2, "your city"),
  state: z.enum(INDIAN_STATES, "Select your state"),
  notes: cleanText(500, 0, "order notes").optional(),
});
export type Customer = z.infer<typeof customerSchema>;

/** What the browser sends: references only — never prices. */
export const cartLineInputSchema = z.object({
  productId: z.string().min(1).max(64),
  variantSku: z.string().min(3).max(64),
  qty: z.number().int().min(1).max(10),
});
export type CartLineInput = z.infer<typeof cartLineInputSchema>;

export const checkoutInputSchema = z.object({
  customer: customerSchema,
  items: z.array(cartLineInputSchema).min(1, "Your cart is empty").max(20),
  couponCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{3,32}$/)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  /** Honeypot: must be empty. Bots fill every field. */
  website: z.string().max(0).optional(),
  turnstileToken: z.string().max(4096).optional(),
});
export type CheckoutInput = z.infer<typeof checkoutInputSchema>;

/** 12-digit UPI transaction reference (UTR / RRN). */
export const utrSchema = z
  .string()
  .trim()
  .regex(/^\d{12}$/, "UTR must be exactly 12 digits");

export const paymentSubmissionSchema = z.object({
  utr: utrSchema,
  website: z.string().max(0).optional(),
});

/** Immutable snapshot of what was bought at what price. */
export const orderItemSchema = z.object({
  productId: z.string(),
  slug: z.string(),
  name: z.string(),
  category: categorySchema,
  sku: z.string(),
  size: sizeSchema.optional(),
  color: z.string().optional(),
  shade: z.string().optional(),
  qty: z.number().int().min(1),
  unitPricePaise: paise,
  lineTotalPaise: paise,
  image: z.string().optional(),
});
export type OrderItem = z.infer<typeof orderItemSchema>;

export const statusHistoryEntrySchema = z.object({
  status: orderStatusSchema,
  at: isoDate,
  /** "customer", "system", or the admin's user ID. */
  by: z.string(),
  note: z.string().max(500).optional(),
});
export type StatusHistoryEntry = z.infer<typeof statusHistoryEntrySchema>;

/** How a paid order was paid: manual UPI to our VPA (UTR checked by admin) or PhonePe gateway. */
export const PAYMENT_METHODS = ["upi_manual", "phonepe"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const orderSchema = z.object({
  id: z.string(),
  orderId: z.string().regex(/^VBR-\d{8}-\d{3,}$/),
  status: orderStatusSchema,
  customer: customerSchema,
  phoneHash: z.string(),
  items: z.array(orderItemSchema).min(1),
  subtotalPaise: paise,
  discountPaise: paise,
  shippingPaise: paise,
  totalPaise: paise,
  couponCode: z.string().optional(),
  utr: z.string().optional(),
  screenshotFileId: z.string().optional(),
  paymentSubmittedAt: isoDate.optional(),
  paidAt: isoDate.optional(),
  trackingNumber: z.string().optional(),
  courier: z.string().optional(),
  receiptFileId: z.string().optional(),
  estimatedDeliveryAt: isoDate.optional(),
  cancelReason: z.string().optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  /** Latest PhonePe checkout attempt (our merchantOrderId: `<orderId>_<suffix>`). */
  pgMerchantOrderId: z.string().optional(),
  /** PhonePe transaction ID of the completed payment. */
  pgTransactionId: z.string().optional(),
  statusHistory: z.array(statusHistoryEntrySchema),
  createdAt: isoDate,
  updatedAt: isoDate,
});
export type Order = z.infer<typeof orderSchema>;
