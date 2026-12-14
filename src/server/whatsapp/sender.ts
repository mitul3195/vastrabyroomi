import "server-only";
import { absoluteUrl, siteConfig } from "@/config/site";
import { formatDate } from "@/lib/format";
import type { Order } from "@/lib/schemas/order";
import { buildWaMeUrl } from "@/lib/whatsapp";
import { buildReceiptMessage, buildShippingMessage } from "@/lib/whatsapp-message";

/**
 * Outbound WhatsApp messages to customers, behind an interface so the click-to-chat (wa.me)
 * implementation can later be swapped for the WhatsApp Business Cloud API (automatic sending)
 * without touching the admin UI or order logic.
 */
export type WhatsAppSendResult =
  /** Admin must open this link (wa.me) and tap send. */
  | { kind: "link"; url: string; message: string }
  /** Sent automatically by an API-backed sender. */
  | { kind: "sent"; messageId: string };

export interface WhatsAppSender {
  readonly automatic: boolean;
  sendReceipt(order: Order): Promise<WhatsAppSendResult>;
  sendShippingUpdate(order: Order): Promise<WhatsAppSendResult>;
}

const customerNumber = (order: Order) => `91${order.customer.phone}`;

export class WaMeLinkSender implements WhatsAppSender {
  readonly automatic = false;

  async sendReceipt(order: Order): Promise<WhatsAppSendResult> {
    const message = buildReceiptMessage(
      order,
      absoluteUrl(`/order/${order.orderId}`),
      siteConfig.name,
      order.estimatedDeliveryAt ? formatDate(order.estimatedDeliveryAt) : undefined,
    );
    return { kind: "link", url: buildWaMeUrl(customerNumber(order), message), message };
  }

  async sendShippingUpdate(order: Order): Promise<WhatsAppSendResult> {
    const message = buildShippingMessage(
      order,
      absoluteUrl(`/order/${order.orderId}`),
      siteConfig.name,
    );
    return { kind: "link", url: buildWaMeUrl(customerNumber(order), message), message };
  }
}

/**
 * Factory. Today only the wa.me link sender exists. To add the Cloud API: implement
 * `CloudApiSender` (POST https://graph.facebook.com/v…/{phone-number-id}/messages with an approved
 * template) and select it here via an env var such as WHATSAPP_SENDER=cloud-api.
 */
export function getWhatsAppSender(): WhatsAppSender {
  return new WaMeLinkSender();
}
