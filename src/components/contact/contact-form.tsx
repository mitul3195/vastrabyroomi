"use client";

import { useActionState, useEffect } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Field, Honeypot, inputClass } from "@/components/forms/field";
import { Turnstile } from "@/components/forms/turnstile";
import { WhatsAppConfirm } from "@/components/order/whatsapp-confirm";
import { submitInquiryAction, type InquiryState } from "@/app/actions/inquiry";

/** Spec order: Product Question, Order Status, Size Help, Returns, Other (+ Bulk/wholesale). */
const TOPICS = [
  ["product_question", "Product question"],
  ["order_status", "Order status"],
  ["size_help", "Size help"],
  ["returns", "Returns / exchange"],
  ["bulk_wholesale", "Bulk / wholesale"],
  ["other", "Other"],
] as const;

export function ContactForm({ defaultType }: { defaultType?: string }) {
  const [state, action, pending] = useActionState<InquiryState, FormData>(submitInquiryAction, {});
  const v = state.values;
  const e = state.fieldErrors ?? {};

  // Saved → open WhatsApp with the details pre-filled (navigation, so popup blockers don't interfere).
  useEffect(() => {
    if (state.ok && state.whatsappUrl) window.location.assign(state.whatsappUrl);
  }, [state.ok, state.whatsappUrl]);

  if (state.ok) {
    return (
      <div role="status" className="space-y-4 rounded-xl border border-success/40 bg-success/5 p-5">
        <p className="flex items-center gap-2 font-semibold text-success">
          <CheckCircle2 className="size-5" aria-hidden /> {state.message}
        </p>
        <p className="text-sm">
          If WhatsApp didn&apos;t open, use the button below to send us your message.
        </p>
        <WhatsAppConfirm url={state.whatsappUrl ?? null} message={state.whatsappText ?? ""} />
      </div>
    );
  }

  const describe = (k: keyof NonNullable<InquiryState["fieldErrors"]>) =>
    e[k] ? { "aria-invalid": true, "aria-describedby": `ct-${k}-error` } : {};

  return (
    <form action={action} className="relative space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="ct-name" label="Your name" error={e.name}>
          <input
            id="ct-name"
            name="name"
            autoComplete="name"
            required
            defaultValue={v?.name}
            className={`${inputClass} h-12`}
            {...describe("name")}
          />
        </Field>
        <Field id="ct-phone" label="Mobile number (WhatsApp)" error={e.phone}>
          <input
            id="ct-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            required
            maxLength={14}
            defaultValue={v?.phone}
            className={`${inputClass} h-12`}
            {...describe("phone")}
          />
        </Field>
      </div>
      <Field id="ct-type" label="What is it about?" error={e.type}>
        <select
          // Remount with the echoed value: React doesn't update a <select>'s default after mount,
          // so without this the topic would reset after a failed submit.
          key={v?.type ?? "initial"}
          id="ct-type"
          name="type"
          required
          defaultValue={v?.type ?? defaultType ?? ""}
          className={`${inputClass} h-12`}
          {...describe("type")}
        >
          <option value="" disabled>
            Choose a topic
          </option>
          {TOPICS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field
        id="ct-message"
        label="Message"
        error={e.message}
        hint="Include your Order ID if you're asking about an order."
      >
        <textarea
          id="ct-message"
          name="message"
          rows={5}
          required
          maxLength={2000}
          defaultValue={v?.message}
          className={`${inputClass} py-2`}
          {...describe("message")}
        />
      </Field>
      <Honeypot />
      <Turnstile />
      <div aria-live="assertive">
        {state.message && !state.ok && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {state.message}
          </p>
        )}
      </div>
      <Button
        type="submit"
        variant="whatsapp"
        size="lg"
        className="w-full sm:w-auto"
        disabled={pending}
      >
        {pending ? (
          <Loader2 className="animate-spin" aria-hidden />
        ) : (
          <WhatsAppIcon className="size-5" />
        )}
        {pending ? "Sending…" : "Send & continue on WhatsApp"}
      </Button>
      <p className="text-xs text-muted-foreground">
        We save your message so it isn&apos;t lost, then open WhatsApp with it filled in. We use
        your number only to reply to you.
      </p>
    </form>
  );
}
