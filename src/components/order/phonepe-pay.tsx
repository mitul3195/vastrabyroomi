"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, ShieldCheck, Smartphone } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";

const POLL_MS = 3000;
const MAX_POLLS = 60; // ~3 minutes; UPI payments usually settle in seconds.
const DONE = ["paid", "packed", "shipped", "delivered"];

type StatusResponse = {
  ok: boolean;
  gatewayState?: "PENDING" | "COMPLETED" | "FAILED" | null;
  status?: string | null;
  message?: string;
};

/**
 * Automatic payment via PhonePe (UPI only). Click → our API creates a PhonePe checkout → the
 * browser goes to PhonePe → PhonePe sends the customer back to the order page with
 * `?payment=phonepe`, where this component polls until the server has confirmed the payment
 * with PhonePe and marked the order paid, then refreshes the page (receipt + confirmation).
 */
export function PhonePePay({
  orderId,
  amountLabel,
  returned,
}: {
  orderId: string;
  amountLabel: string;
  returned: boolean;
}) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "checking" | "failed" | "slow">(
    returned ? "checking" : "idle",
  );

  useEffect(() => {
    if (phase !== "checking") return;
    let polls = 0;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      polls += 1;
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/phonepe`, {
          cache: "no-store",
        });
        const data = (await res.json()) as StatusResponse;
        if (stopped) return;
        if (data.status && DONE.includes(data.status)) {
          track("payment_confirmed", { order_id: orderId, method: "phonepe" });
          router.refresh();
          return;
        }
        if (data.gatewayState === "FAILED") return setPhase("failed");
        if (data.ok && data.gatewayState === null) return setPhase("idle"); // no attempt found
      } catch {
        // network blip — keep polling
      }
      if (stopped) return;
      if (polls >= MAX_POLLS) return setPhase("slow");
      timer = setTimeout(poll, POLL_MS);
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [phase, orderId, router]);

  async function start() {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/phonepe`, {
        method: "POST",
      });
      const data = (await res.json()) as { ok: boolean; url?: string; message?: string };
      if (!data.ok || !data.url) {
        setError(data.message ?? "Couldn't start the payment. Please try again.");
        setStarting(false);
        return;
      }
      track("upi_payment_initiated", { order_id: orderId, method: "phonepe" });
      window.location.assign(data.url);
    } catch {
      setError("Network error — please check your connection and try again.");
      setStarting(false);
    }
  }

  if (phase === "checking") {
    return (
      <div role="status" className="flex items-start gap-3 rounded-lg bg-accent p-4 text-sm">
        <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-primary" aria-hidden />
        <div>
          <p className="font-semibold">Confirming your payment with PhonePe…</p>
          <p className="mt-1 text-muted-foreground">
            This usually takes a few seconds. Please don&apos;t pay again.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {phase === "failed" && (
        <p role="alert" className="flex gap-2 rounded-lg bg-destructive/5 p-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          The payment didn&apos;t go through or was cancelled. No money was taken — you can try
          again.
        </p>
      )}
      {phase === "slow" && (
        <p role="alert" className="flex gap-2 rounded-lg bg-accent p-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          We haven&apos;t received confirmation yet. If money was deducted, don&apos;t pay again —
          it will update automatically (refresh this page in a minute), or message us on WhatsApp.
        </p>
      )}
      <Button size="lg" className="min-h-12 w-full" onClick={start} disabled={starting}>
        {starting ? (
          <Loader2 className="size-5 animate-spin" aria-hidden />
        ) : (
          <Smartphone className="size-5" aria-hidden />
        )}
        {starting ? "Opening secure payment…" : `Pay ${amountLabel} with UPI`}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 text-success" aria-hidden />
        Secure checkout by PhonePe · Google Pay, PhonePe, Paytm &amp; all UPI apps · your order is
        confirmed instantly
      </p>
    </div>
  );
}
