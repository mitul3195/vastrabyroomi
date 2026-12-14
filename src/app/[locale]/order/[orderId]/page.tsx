import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Download, Info, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { LookupForm } from "@/components/order/lookup-form";
import { PaymentConfirmForm } from "@/components/order/payment-confirm-form";
import { PhonePePay } from "@/components/order/phonepe-pay";
import { StatusTimeline } from "@/components/order/status-timeline";
import { UpiPayment } from "@/components/order/upi-payment";
import { WhatsAppConfirm } from "@/components/order/whatsapp-confirm";
import { isPlaceholder, isWhatsAppOrdering, siteConfig } from "@/config/site";
import { formatDate, formatINR } from "@/lib/format";
import { isValidOrderId, normaliseOrderId } from "@/lib/order-id";
import { ORDER_STATUS_LABELS } from "@/lib/schemas/order";
import { NOINDEX } from "@/lib/seo";
import { isValidVpa } from "@/lib/upi";
import { formatIst } from "@/lib/whatsapp-message";
import {
  getOrderForCustomer,
  toCustomerView,
  whatsappConfirmationFor,
  whatsappOrderRequestFor,
} from "@/server/orders";
import { phonePeEnabled } from "@/server/payments/phonepe";
import { hasOrderAccess } from "@/server/security/order-access";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/order/[orderId]">): Promise<Metadata> {
  const { orderId } = await params;
  return { title: `Order ${normaliseOrderId(orderId)}`, robots: NOINDEX };
}

const CONFIRMATION_NOTE = isWhatsAppOrdering()
  ? "Your order is confirmed once we've checked availability with you on WhatsApp and received your UPI payment."
  : "Your order is confirmed only after we verify your UPI payment. We'll message you on WhatsApp once it's verified.";

export default async function OrderPage({
  params,
  searchParams,
}: PageProps<"/[locale]/order/[orderId]">) {
  const { locale, orderId: rawId } = await params;
  const returnedFromGateway = (await searchParams).payment === "phonepe";
  setRequestLocale(locale);
  const orderId = normaliseOrderId(decodeURIComponent(rawId));
  if (!isValidOrderId(orderId)) notFound();

  // Without the signed access cookie, ask for the phone number — never reveal order details.
  if (!(await hasOrderAccess(orderId))) {
    return (
      <div className="container-page max-w-lg py-12">
        <Lock className="size-8 text-primary" aria-hidden />
        <h1 className="mt-3 text-3xl font-semibold text-primary">Verify your order</h1>
        <p className="mt-2 text-muted-foreground">
          To view order <strong className="text-foreground">{orderId}</strong>, enter the mobile
          number used at checkout.
        </p>
        <div className="mt-6">
          <LookupForm fixedOrderId={orderId} submitLabel="View my order" />
        </div>
      </div>
    );
  }

  const order = await getOrderForCustomer(orderId);
  if (!order) notFound();
  const view = toCustomerView(order);
  const upiId = siteConfig.payment.upiId;
  const upiParams =
    !isPlaceholder(upiId) && isValidVpa(upiId)
      ? {
          upiId,
          payeeName: siteConfig.payment.upiPayeeName,
          amountPaise: view.totalPaise,
          note: view.orderId,
        }
      : null;
  const whatsapp = whatsappConfirmationFor(order);
  const gateway = phonePeEnabled();
  const paidOnline = view.paymentMethod === "phonepe";
  const whatsappMode = isWhatsAppOrdering();
  const orderRequest = whatsappMode ? whatsappOrderRequestFor(order) : null;

  const manualPayment = (
    <>
      <section aria-labelledby="pay-title" className="rounded-xl border bg-card p-5 md:p-6">
        <h2 id="pay-title" className="mb-4 text-2xl font-semibold">
          {gateway ? "Pay to our UPI ID" : "Step 2: Pay via UPI"}
        </h2>
        <UpiPayment params={upiParams} />
      </section>
      <section aria-labelledby="confirm-title" className="rounded-xl border bg-card p-5 md:p-6">
        <h2 id="confirm-title" className="text-2xl font-semibold">
          {gateway ? "Then confirm your payment" : "Step 3: Confirm your payment"}
        </h2>
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          After paying, enter the UTR from your UPI app. We save it with your order and then open
          WhatsApp with your order details filled in.
        </p>
        <PaymentConfirmForm orderId={view.orderId} />
      </section>
    </>
  );

  return (
    <div className="container-page py-8 md:py-12">
      <p className="text-sm text-muted-foreground">
        Placed on {formatIst(new Date(view.createdAt))}
      </p>
      <h1 className="mt-1 text-3xl font-semibold text-primary md:text-4xl">Order {view.orderId}</h1>
      <p className="mt-2 inline-flex rounded-full bg-secondary px-3 py-1 text-sm font-medium">
        {ORDER_STATUS_LABELS[view.status]}
      </p>

      <section aria-label="Order status" className="mt-6 rounded-xl border bg-card p-5">
        <StatusTimeline status={view.status} history={view.statusHistory} />
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-8">
          {view.status === "pending_payment" && orderRequest && (
            <section
              aria-labelledby="send-title"
              className="rounded-xl border-2 border-whatsapp/40 bg-card p-5 md:p-6"
            >
              <h2 id="send-title" className="text-2xl font-semibold">
                Step 2: Send your order on WhatsApp
              </h2>
              <p className="mt-1 text-muted-foreground">
                Tap the button to send us your order — your items, sizes and address are already
                filled in.
              </p>
              <ol className="mt-4 mb-5 space-y-1.5 text-sm">
                <li>
                  <strong>1.</strong> We confirm availability and your size on WhatsApp.
                </li>
                <li>
                  <strong>2.</strong> We share our UPI details — pay{" "}
                  <strong>{formatINR(view.totalPaise)}</strong> from any UPI app.
                </li>
                <li>
                  <strong>3.</strong> Once paid, we pack and ship your order and send you the
                  receipt.
                </li>
              </ol>
              <WhatsAppConfirm
                url={orderRequest.url}
                message={orderRequest.message}
                label="Send order on WhatsApp"
              />
            </section>
          )}

          {view.status === "pending_payment" && !whatsappMode && !gateway && manualPayment}

          {view.status === "pending_payment" && !whatsappMode && gateway && (
            <>
              <section
                aria-labelledby="online-pay-title"
                className="rounded-xl border bg-card p-5 md:p-6"
              >
                <h2 id="online-pay-title" className="text-2xl font-semibold">
                  Step 2: Pay with UPI
                </h2>
                <p className="mt-1 mb-4 text-sm text-muted-foreground">
                  Pay securely with any UPI app. Your order is confirmed automatically — no UTR or
                  screenshot needed.
                </p>
                <PhonePePay
                  orderId={view.orderId}
                  amountLabel={formatINR(view.totalPaise)}
                  returned={returnedFromGateway}
                />
              </section>
              <details className="group rounded-xl border bg-card p-5 md:p-6">
                <summary className="cursor-pointer py-1 font-medium text-primary">
                  Prefer to pay to our UPI ID directly? (we verify it manually)
                </summary>
                <div className="mt-4 space-y-6">{manualPayment}</div>
              </details>
            </>
          )}

          {view.status === "payment_submitted" && (
            <section
              aria-labelledby="verify-title"
              className="rounded-xl border bg-card p-5 md:p-6"
            >
              <h2 id="verify-title" className="text-2xl font-semibold">
                We&apos;re verifying your payment
              </h2>
              <p className="mt-2 text-sm">
                UTR <strong className="font-mono">{view.utr}</strong> received
                {view.paymentSubmittedAt && ` on ${formatIst(new Date(view.paymentSubmittedAt))}`}
                {view.hasScreenshot && " with a payment screenshot"}. If you haven&apos;t sent the
                WhatsApp message yet, please send it now — it helps us verify faster.
              </p>
              {whatsapp && (
                <div className="mt-4">
                  <WhatsAppConfirm url={whatsapp.url} message={whatsapp.message} />
                </div>
              )}
              <details className="mt-6 border-t pt-4">
                <summary className="cursor-pointer py-1 text-sm font-medium text-primary">
                  Entered the wrong UTR? Update it
                </summary>
                <div className="mt-4">
                  <PaymentConfirmForm orderId={view.orderId} initialUtr={view.utr} mode="update" />
                </div>
              </details>
            </section>
          )}

          {["paid", "packed", "shipped", "delivered"].includes(view.status) && (
            <section aria-labelledby="paid-title" className="rounded-xl border bg-card p-5 md:p-6">
              <h2 id="paid-title" className="text-2xl font-semibold">
                {view.status === "delivered"
                  ? "Delivered — enjoy!"
                  : "Payment received — thank you!"}
              </h2>
              <dl className="mt-3 space-y-1 text-sm">
                {view.paidAt && (
                  <div>
                    <dt className="inline font-medium">
                      {paidOnline ? "Paid online: " : "Payment verified: "}
                    </dt>
                    <dd className="inline">{formatIst(new Date(view.paidAt))}</dd>
                  </div>
                )}
                {paidOnline && (
                  <div>
                    <dt className="inline font-medium">Payment ref: </dt>
                    <dd className="inline font-mono">
                      {view.utr ?? view.pgTransactionId ?? "—"} (PhonePe UPI)
                    </dd>
                  </div>
                )}
                {view.estimatedDeliveryAt && view.status !== "delivered" && (
                  <div>
                    <dt className="inline font-medium">Estimated delivery: </dt>
                    <dd className="inline">{formatDate(view.estimatedDeliveryAt)}</dd>
                  </div>
                )}
                {view.trackingNumber && (
                  <div>
                    <dt className="inline font-medium">Tracking: </dt>
                    <dd className="inline font-mono">
                      {view.courier ? `${view.courier} · ` : ""}
                      {view.trackingNumber}
                    </dd>
                  </div>
                )}
              </dl>
              <Button asChild variant="outline" className="mt-5">
                <a href={`/api/receipts/${view.orderId}`}>
                  <Download className="size-4" aria-hidden />
                  Download payment receipt (PDF)
                </a>
              </Button>
              {paidOnline && view.status === "paid" && whatsapp && (
                <div className="mt-6 border-t pt-4">
                  <p className="mb-3 text-sm text-muted-foreground">
                    Your payment is confirmed. Send us your order confirmation on WhatsApp so we can
                    pack it right away:
                  </p>
                  <WhatsAppConfirm url={whatsapp.url} message={whatsapp.message} />
                </div>
              )}
            </section>
          )}

          {view.status !== "cancelled" && view.status !== "delivered" && (
            <p className="flex gap-2 rounded-lg bg-accent p-4 text-sm">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              {CONFIRMATION_NOTE}
            </p>
          )}
        </div>

        <aside
          aria-labelledby="summary-title"
          className="h-fit space-y-4 rounded-xl border bg-card p-5"
        >
          <h2 id="summary-title" className="text-xl font-semibold">
            Order summary
          </h2>
          <ul className="divide-y text-sm">
            {view.items.map((i) => (
              <li key={i.sku} className="flex gap-3 py-3">
                <div className="relative h-16 w-13 shrink-0 overflow-hidden rounded-md bg-muted">
                  {i.image && (
                    <Image src={i.image} alt="" fill sizes="52px" className="object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/product/${i.slug}`} className="font-medium hover:text-primary">
                    {i.name}
                  </Link>
                  <p className="text-muted-foreground">
                    {[i.size && `Size ${i.size}`, i.color, i.shade].filter(Boolean).join(" · ")}
                    {` · Qty ${i.qty}`}
                  </p>
                </div>
                <span className="tabular-nums">{formatINR(i.lineTotalPaise)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t pt-3 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatINR(view.subtotalPaise)}</dd>
            </div>
            {view.discountPaise > 0 && (
              <div className="flex justify-between text-success">
                <dt>Discount{view.couponCode && ` (${view.couponCode})`}</dt>
                <dd className="tabular-nums">−{formatINR(view.discountPaise)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Shipping</dt>
              <dd className="tabular-nums">
                {view.shippingPaise ? formatINR(view.shippingPaise) : "Free"}
              </dd>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatINR(view.totalPaise)}</dd>
            </div>
          </dl>
          <div className="border-t pt-3 text-sm">
            <h3 className="font-sans font-semibold">Delivering to</h3>
            <address className="mt-1 text-muted-foreground not-italic">
              {view.customer.name}
              <br />
              {view.customer.address}
              <br />
              {view.customer.city}, {view.customer.state} – {view.customer.pincode}
              <br />
              +91 {view.customer.phone}
            </address>
          </div>
        </aside>
      </div>
    </div>
  );
}
