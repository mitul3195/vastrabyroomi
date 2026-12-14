import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download, FileImage, Phone } from "lucide-react";
import { OrderActions } from "@/components/admin/order-actions";
import { StatusBadge } from "@/components/admin/status-badge";
import { PageHeader } from "@/components/admin/ui";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { isWhatsAppOrdering } from "@/config/site";
import { formatDate, formatINR } from "@/lib/format";
import { ORDER_STATUS_LABELS } from "@/lib/schemas/order";
import { buildWaMeUrl } from "@/lib/whatsapp";
import { formatIst } from "@/lib/whatsapp-message";
import { requireAdmin } from "@/server/auth/admin";
import { getRepositories } from "@/server/repositories";
import { getWhatsAppSender } from "@/server/whatsapp/sender";

export const metadata: Metadata = { title: "Order" };

const PAID_STATES = ["paid", "packed", "shipped", "delivered"];

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const repos = getRepositories();
  const order = await repos.orders.getById(id);
  if (!order) notFound();
  const audit = await repos.auditLog.list({ entity: "order", entityId: order.orderId, limit: 50 });

  const isPaid = PAID_STATES.includes(order.status);
  const sender = getWhatsAppSender();
  const receiptMsg = isPaid ? await sender.sendReceipt(order) : null;
  const shippingMsg = order.status === "shipped" ? await sender.sendShippingUpdate(order) : null;
  const chatUrl = buildWaMeUrl(
    `91${order.customer.phone}`,
    `Hi ${order.customer.name}, this is Vastra By RooMi about your order ${order.orderId}.`,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/admin/orders", label: "All orders" }}
        eyebrow={`Placed ${formatIst(new Date(order.createdAt))}`}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{order.orderId}</span>
            <StatusBadge status={order.status} className="text-sm" />
          </span>
        }
        description={
          <>
            {order.customer.name} · +91 {order.customer.phone} ·{" "}
            <strong className="text-foreground">{formatINR(order.totalPaise)}</strong>
          </>
        }
        actions={
          <>
            <Button asChild variant="whatsapp">
              <a href={chatUrl} target="_blank" rel="noopener">
                <WhatsAppIcon className="size-4" /> Chat with customer
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href={`tel:+91${order.customer.phone}`}>
                <Phone className="size-4" aria-hidden /> Call
              </a>
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="payment" className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 id="payment" className="font-sans text-base font-semibold">
              Payment
            </h2>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Amount due</dt>
                <dd className="text-xl font-semibold tabular-nums">
                  {formatINR(order.totalPaise)}
                </dd>
              </div>
              {(!isWhatsAppOrdering() || order.utr) && (
                <div>
                  <dt className="text-muted-foreground">UTR</dt>
                  <dd className="font-mono text-base">{order.utr ?? "Not submitted yet"}</dd>
                </div>
              )}
              {(!isWhatsAppOrdering() || order.paymentSubmittedAt) && (
                <div>
                  <dt className="text-muted-foreground">Submitted</dt>
                  <dd>
                    {order.paymentSubmittedAt ? formatIst(new Date(order.paymentSubmittedAt)) : "—"}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-muted-foreground">
                  {isWhatsAppOrdering() ? "Paid on" : "Verified"}
                </dt>
                <dd>{order.paidAt ? formatIst(new Date(order.paidAt)) : "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Method</dt>
                <dd>
                  {order.paymentMethod === "phonepe"
                    ? "PhonePe UPI — confirmed automatically"
                    : order.paymentMethod === "upi_manual"
                      ? "Manual UPI (UTR verified by admin)"
                      : order.pgMerchantOrderId
                        ? "PhonePe payment started, not completed"
                        : "—"}
                </dd>
              </div>
              {order.pgTransactionId && (
                <div>
                  <dt className="text-muted-foreground">PhonePe transaction ID</dt>
                  <dd className="font-mono break-all">{order.pgTransactionId}</dd>
                </div>
              )}
            </dl>
            {order.screenshotFileId ? (
              <a
                href={`/api/admin/orders/${order.id}/screenshot`}
                target="_blank"
                rel="noopener"
                className="mt-4 block w-fit rounded-lg border p-2 hover:border-primary"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- private, admin-only image route */}
                <img
                  src={`/api/admin/orders/${order.id}/screenshot`}
                  alt={`Payment screenshot uploaded for ${order.orderId}`}
                  className="max-h-80 w-auto rounded"
                />
                <span className="mt-1 flex items-center gap-1 text-xs text-primary">
                  <FileImage className="size-3.5" aria-hidden /> Open full size
                </span>
              </a>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">No payment screenshot uploaded.</p>
            )}
            {order.paymentMethod === "phonepe" ? (
              <p className="mt-4 rounded-lg bg-accent p-3 text-xs">
                Paid through PhonePe — the amount was checked against this order automatically. The
                money settles to your bank as per your PhonePe settlement cycle.
              </p>
            ) : isWhatsAppOrdering() ? (
              <p className="mt-4 rounded-lg bg-accent p-3 text-xs">
                WhatsApp order: confirm availability and size with the customer in the chat, share
                your UPI details, and mark paid only after a credit of exactly{" "}
                {formatINR(order.totalPaise)} appears in your bank or UPI app.
              </p>
            ) : (
              <p className="mt-4 rounded-lg bg-accent p-3 text-xs">
                Before marking paid, confirm a credit of exactly {formatINR(order.totalPaise)} with
                this UTR in your bank or UPI app. The note should mention {order.orderId}.
              </p>
            )}
          </section>

          <section aria-labelledby="items" className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 id="items" className="font-sans text-base font-semibold">
              Items
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Items in this order</caption>
                <thead className="text-left text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-2 font-medium">
                      Item
                    </th>
                    <th scope="col" className="py-2 font-medium">
                      SKU
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Qty
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Price
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {order.items.map((i) => (
                    <tr key={i.sku}>
                      <td className="py-2 pr-3">
                        {i.name}
                        <span className="block text-xs text-muted-foreground">
                          {[i.size && `Size ${i.size}`, i.color, i.shade]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </td>
                      <td className="py-2 pr-3 font-mono text-xs">{i.sku}</td>
                      <td className="py-2 text-right">{i.qty}</td>
                      <td className="py-2 text-right tabular-nums">
                        {formatINR(i.unitPricePaise)}
                      </td>
                      <td className="py-2 text-right tabular-nums">
                        {formatINR(i.lineTotalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="mt-3 ml-auto max-w-xs space-y-1 border-t pt-3 text-sm">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatINR(order.subtotalPaise)}</dd>
              </div>
              {order.discountPaise > 0 && (
                <div className="flex justify-between">
                  <dt>Discount ({order.couponCode})</dt>
                  <dd className="tabular-nums">−{formatINR(order.discountPaise)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd className="tabular-nums">
                  {order.shippingPaise ? formatINR(order.shippingPaise) : "Free"}
                </dd>
              </div>
              <div className="flex justify-between font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatINR(order.totalPaise)}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="customer" className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 id="customer" className="font-sans text-base font-semibold">
              Customer
            </h2>
            <address className="mt-2 text-sm not-italic">
              <strong>{order.customer.name}</strong>
              <br />
              +91 {order.customer.phone}
              <br />
              {order.customer.address}
              <br />
              {order.customer.city}, {order.customer.state} – {order.customer.pincode}
            </address>
            {order.customer.notes && (
              <p className="mt-3 rounded-lg bg-secondary p-3 text-sm">
                <strong>Note:</strong> {order.customer.notes}
              </p>
            )}
          </section>

          <section aria-labelledby="history" className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 id="history" className="font-sans text-base font-semibold">
              Status history
            </h2>
            <ol className="mt-3 space-y-2 text-sm">
              {order.statusHistory.map((h, i) => (
                <li key={i} className="flex flex-wrap gap-x-2">
                  <span className="font-medium">{ORDER_STATUS_LABELS[h.status]}</span>
                  <span className="text-muted-foreground">
                    {formatIst(new Date(h.at))} · by {h.by}
                  </span>
                  {h.note && <span className="w-full text-muted-foreground">{h.note}</span>}
                </li>
              ))}
            </ol>
            {audit.length > 0 && (
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer font-medium">
                  Admin audit log ({audit.length})
                </summary>
                <ul className="mt-2 space-y-1 text-muted-foreground">
                  {audit.map((a) => (
                    <li key={a.id}>
                      {formatIst(new Date(a.createdAt))} — {a.action} by {a.adminId}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="actions" className="rounded-2xl border bg-card p-5 shadow-sm">
            <h2 id="actions" className="mb-3 font-sans text-base font-semibold">
              Actions
            </h2>
            <OrderActions id={order.id} status={order.status} canRegenerateReceipt={isPaid} />
          </section>

          <section aria-labelledby="comms" className="space-y-3 rounded-xl border bg-card p-5">
            <h2 id="comms" className="font-sans text-base font-semibold">
              Customer messages
            </h2>
            {receiptMsg?.kind === "link" && (
              <Button asChild variant="whatsapp" className="w-full">
                <a href={receiptMsg.url} target="_blank" rel="noopener">
                  <WhatsAppIcon className="size-5" /> Send receipt on WhatsApp
                </a>
              </Button>
            )}
            {shippingMsg?.kind === "link" && (
              <Button asChild variant="outline" className="w-full">
                <a href={shippingMsg.url} target="_blank" rel="noopener">
                  <WhatsAppIcon className="size-5" /> Send shipping update
                </a>
              </Button>
            )}
            <Button asChild variant="ghost" className="w-full">
              <a href={chatUrl} target="_blank" rel="noopener">
                <WhatsAppIcon className="size-5" /> Chat with customer
              </a>
            </Button>
            {isPaid && (
              <Button asChild variant="outline" className="w-full">
                <a href={`/api/receipts/${order.orderId}`}>
                  <Download className="size-4" aria-hidden /> Download receipt PDF
                </a>
              </Button>
            )}
            {order.estimatedDeliveryAt && (
              <p className="text-sm text-muted-foreground">
                Estimated delivery: {formatDate(order.estimatedDeliveryAt)}
              </p>
            )}
            {order.trackingNumber && (
              <p className="text-sm">
                Tracking: {order.courier} ·{" "}
                <span className="font-mono">{order.trackingNumber}</span>
              </p>
            )}
            {order.cancelReason && (
              <p className="text-sm text-destructive">Cancelled: {order.cancelReason}</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
