"use client";

import { useEffect, useState } from "react";
import { useClientValue } from "@/lib/use-is-client";
import { Check, Copy, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatINR } from "@/lib/format";
import { buildUpiLink, UPI_APPS, type UpiPaymentParams } from "@/lib/upi";

type Platform = "android" | "ios" | "desktop" | "unknown";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  return "desktop";
}

/**
 * Step 2: pay. Shows the exact amount, the UPI ID (copy), a QR code for the exact amount
 * (generated in the browser — `qrcode` is loaded on demand), a generic "Pay with UPI app" deep
 * link and app-specific buttons on Android where those schemes work.
 */
export function UpiPayment({ params }: { params: UpiPaymentParams | null }) {
  const platform = useClientValue<Platform>(detectPlatform, "unknown");
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const link = params ? buildUpiLink(params) : null;

  useEffect(() => {
    if (!link) return;
    let cancelled = false;
    import("qrcode")
      .then((QR) =>
        QR.toString(link, {
          type: "svg",
          errorCorrectionLevel: "M",
          margin: 1,
          color: { dark: "#2b1b20", light: "#ffffff" },
        }),
      )
      .then(
        (svg) => !cancelled && setQr(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`),
      )
      .catch(() => !cancelled && setQr(null));
    return () => {
      cancelled = true;
    };
  }, [link]);

  if (!params || !link) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-destructive/40 bg-destructive/5 p-5 text-sm"
      >
        <p className="font-semibold">UPI payment is not set up yet.</p>
        <p className="mt-1">
          The store&apos;s UPI ID hasn&apos;t been configured (NEXT_PUBLIC_UPI_ID). Please contact
          us on WhatsApp to complete your payment.
        </p>
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(params.upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="text-sm text-muted-foreground">Amount to pay</p>
        <p className="text-4xl font-semibold tabular-nums">{formatINR(params.amountPaise)}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          to <span className="font-medium text-foreground">{params.payeeName}</span> · note:{" "}
          {params.note}
        </p>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <div className="flex flex-col items-center gap-3 rounded-xl border bg-white p-4">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element -- data: URI generated in the browser
            <img
              src={qr}
              width={220}
              height={220}
              alt={`UPI QR code to pay ${formatINR(params.amountPaise)} to ${params.payeeName}`}
            />
          ) : (
            <div
              className="size-[220px] animate-pulse rounded bg-muted"
              aria-label="Generating QR code"
            />
          )}
          <p className="text-center text-sm text-muted-foreground">
            Scan with any UPI app — Google Pay, PhonePe, Paytm, BHIM or your bank&apos;s app.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium">UPI ID</p>
            <div className="mt-1 flex items-center gap-2 rounded-lg border bg-background p-2 pl-3">
              <code className="flex-1 truncate text-base">{params.upiId}</code>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={copy}
                aria-label={`Copy UPI ID ${params.upiId}`}
              >
                {copied ? (
                  <Check className="size-4" aria-hidden />
                ) : (
                  <Copy className="size-4" aria-hidden />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <span className="sr-only" aria-live="polite">
              {copied ? "UPI ID copied to clipboard" : ""}
            </span>
          </div>

          {platform !== "desktop" && (
            <Button asChild size="lg" className="w-full">
              <a
                href={link}
                data-track="upi_payment_initiated"
                data-track-params={JSON.stringify({
                  method: "upi_app",
                  value: params.amountPaise / 100,
                  transaction_id: params.note,
                })}
              >
                <Smartphone aria-hidden />
                Pay {formatINR(params.amountPaise)} with UPI app
              </a>
            </Button>
          )}

          {platform === "android" && (
            <div>
              <p className="mb-2 text-sm text-muted-foreground">Or open a specific app:</p>
              <ul className="grid grid-cols-2 gap-2">
                {UPI_APPS.map((app) => (
                  <li key={app.id}>
                    <a
                      href={buildUpiLink(params, app.id)}
                      data-track="upi_payment_initiated"
                      data-track-params={JSON.stringify({
                        method: app.id,
                        value: params.amountPaise / 100,
                        transaction_id: params.note,
                      })}
                      className="flex min-h-11 items-center justify-center rounded-full border px-3 text-sm font-medium hover:border-primary"
                    >
                      {app.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {platform === "ios" && (
            <p className="rounded-lg bg-accent p-3 text-sm">
              On iPhone, the button may not open every UPI app. If nothing happens, copy the UPI ID
              and pay the exact amount in your UPI app, or scan the QR code from another phone.
            </p>
          )}
          {platform === "desktop" && (
            <p className="rounded-lg bg-accent p-3 text-sm">
              Scan the QR code with your phone&apos;s UPI app, or send{" "}
              {formatINR(params.amountPaise)} to the UPI ID above.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Please pay the exact amount and add the Order ID ({params.note}) as the note if your app
            asks.
          </p>
        </div>
      </div>
    </div>
  );
}
