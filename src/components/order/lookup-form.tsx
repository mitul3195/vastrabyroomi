"use client";

import { useActionState } from "react";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Honeypot, inputClass } from "@/components/forms/field";
import { Turnstile } from "@/components/forms/turnstile";
import { lookupOrderAction, type LookupState } from "@/app/actions/orders";

/**
 * Order ID + mobile verification. Used on /track-order (both fields editable) and on
 * /order/[id] when this browser doesn't have access yet (Order ID fixed).
 */
export function LookupForm({
  fixedOrderId,
  submitLabel = "Find my order",
}: {
  fixedOrderId?: string;
  submitLabel?: string;
}) {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupOrderAction, {
    orderId: fixedOrderId,
  });

  return (
    <form action={action} className="relative space-y-4" noValidate>
      {fixedOrderId ? (
        <input type="hidden" name="orderId" value={fixedOrderId} />
      ) : (
        <Field
          id="lk-order"
          label="Order ID"
          hint="Looks like VBR-20261129-001 — it's in your WhatsApp message."
        >
          <input
            id="lk-order"
            name="orderId"
            defaultValue={state.orderId}
            required
            autoCapitalize="characters"
            placeholder="VBR-YYYYMMDD-001"
            aria-describedby="lk-order-hint"
            className={`${inputClass} h-12 uppercase`}
          />
        </Field>
      )}
      <Field id="lk-phone" label="Mobile number used at checkout">
        <input
          id="lk-phone"
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          defaultValue={state.phone}
          required
          maxLength={14}
          className={`${inputClass} h-12`}
        />
      </Field>
      <Honeypot />
      <Turnstile />
      <div aria-live="assertive">
        {state.message && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {state.message}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Search aria-hidden />}
        {pending ? "Checking…" : submitLabel}
      </Button>
    </form>
  );
}
