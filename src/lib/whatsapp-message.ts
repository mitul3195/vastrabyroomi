import { formatINR } from "./format";

/**
 * Plain-text WhatsApp messages (pre-filled via wa.me?text=). Kept framework-free and unit
 * tested; used by the order flow and later by the admin "Send receipt" button.
 */
export type MessageOrder = {
  orderId: string;
  customer: {
    name: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    notes?: string;
  };
  items: {
    name: string;
    size?: string;
    color?: string;
    shade?: string;
    qty: number;
    lineTotalPaise: number;
  }[];
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  totalPaise: number;
  couponCode?: string;
};

const istFormatter = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

export function formatIst(date: Date): string {
  return `${istFormatter.format(date)} IST`;
}

function itemLine(i: MessageOrder["items"][number], n: number): string {
  const variant = [i.size && `Size ${i.size}`, i.color, i.shade].filter(Boolean).join(", ");
  return `${n}. ${i.name}${variant ? ` (${variant})` : ""} × ${i.qty} = ${formatINR(i.lineTotalPaise)}`;
}

/**
 * Message the CUSTOMER sends us after paying. `kind: "verify"` (manual UPI: please check my UTR)
 * or `"confirmed"` (paid online via PhonePe, already confirmed automatically — an acknowledgement).
 */
export function buildPaymentConfirmationMessage(
  order: MessageOrder,
  utr: string,
  paidAt: Date,
  brandName: string,
  kind: "verify" | "confirmed" = "verify",
): string {
  const c = order.customer;
  const confirmed = kind === "confirmed";
  const lines = [
    confirmed
      ? `Hi ${brandName}, I have paid online for my order (confirmed).`
      : `Hi ${brandName}, I have paid for my order.`,
    "",
    `*Order ID:* ${order.orderId}`,
    `*Name:* ${c.name}`,
    `*Phone:* +91 ${c.phone}`,
    `*Address:* ${c.address}, ${c.city}, ${c.state} - ${c.pincode}`,
    "",
    "*Items:*",
    ...order.items.map((item, i) => itemLine(item, i + 1)),
    "",
    `Subtotal: ${formatINR(order.subtotalPaise)}`,
    ...(order.discountPaise > 0
      ? [
          `Discount${order.couponCode ? ` (${order.couponCode})` : ""}: −${formatINR(order.discountPaise)}`,
        ]
      : []),
    `Shipping: ${order.shippingPaise ? formatINR(order.shippingPaise) : "Free"}`,
    `*Total paid: ${formatINR(order.totalPaise)}*`,
    "",
    confirmed ? `*Payment ref:* ${utr} (PhonePe UPI)` : `*UPI UTR:* ${utr}`,
    `*Paid on:* ${formatIst(paidAt)}`,
    "",
    confirmed
      ? "Payment was confirmed automatically. Please pack my order. Thank you!"
      : "Please verify my payment. Thank you!",
  ];
  return lines.join("\n");
}

/**
 * WhatsApp ordering: the message the CUSTOMER sends right after placing an order — the full order
 * so we can confirm availability and share payment details in the chat.
 */
export function buildOrderRequestMessage(order: MessageOrder, brandName: string): string {
  const c = order.customer;
  const lines = [
    `Hi ${brandName}, I'd like to place this order:`,
    "",
    `*Order ID:* ${order.orderId}`,
    "",
    "*Items:*",
    ...order.items.map((item, i) => itemLine(item, i + 1)),
    "",
    `Subtotal: ${formatINR(order.subtotalPaise)}`,
    ...(order.discountPaise > 0
      ? [
          `Discount${order.couponCode ? ` (${order.couponCode})` : ""}: −${formatINR(order.discountPaise)}`,
        ]
      : []),
    `Shipping: ${order.shippingPaise ? formatINR(order.shippingPaise) : "Free"}`,
    `*Total: ${formatINR(order.totalPaise)}*`,
    "",
    "*Deliver to:*",
    c.name,
    `+91 ${c.phone}`,
    `${c.address}, ${c.city}, ${c.state} - ${c.pincode}`,
    ...(c.notes ? ["", `*Note:* ${c.notes}`] : []),
    "",
    "Please confirm availability and share the payment details. Thank you!",
  ];
  return lines.join("\n");
}

/** Message the ADMIN sends the customer with the receipt (Phase 5). */
export function buildReceiptMessage(
  order: Pick<MessageOrder, "orderId" | "totalPaise"> & { customer: { name: string } },
  receiptUrl: string,
  brandName: string,
  estimatedDelivery?: string,
): string {
  return [
    `Hi ${order.customer.name}, thank you for shopping with ${brandName}!`,
    "",
    `We have received your payment of ${formatINR(order.totalPaise)} for order *${order.orderId}*. ✅`,
    ...(estimatedDelivery ? [`Estimated delivery: ${estimatedDelivery}`] : []),
    "",
    `Your receipt: ${receiptUrl}`,
    "(Open the link and enter your mobile number to view or download it.)",
  ].join("\n");
}

/** Shipping update the ADMIN sends the customer. */
export function buildShippingMessage(
  order: { orderId: string; customer: { name: string }; courier?: string; trackingNumber?: string },
  orderUrl: string,
  brandName: string,
): string {
  return [
    `Hi ${order.customer.name}, good news from ${brandName}! 📦`,
    "",
    `Your order *${order.orderId}* has been shipped.`,
    ...(order.courier ? [`Courier: ${order.courier}`] : []),
    ...(order.trackingNumber ? [`Tracking number: ${order.trackingNumber}`] : []),
    "",
    `Order status: ${orderUrl}`,
  ].join("\n");
}

/** Contact-form inquiry, sent by the CUSTOMER after the inquiry is saved. */
export function buildInquiryMessage(
  inquiry: { name: string; phone: string; typeLabel: string; message: string },
  brandName: string,
): string {
  return [
    `Hi ${brandName}, I have a question (${inquiry.typeLabel}).`,
    "",
    `*Name:* ${inquiry.name}`,
    `*Phone:* +91 ${inquiry.phone}`,
    "",
    inquiry.message,
  ].join("\n");
}
