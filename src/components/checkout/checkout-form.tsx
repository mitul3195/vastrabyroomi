"use client";

import { useEffect, useState } from "react";
import { useIsClient } from "@/lib/use-is-client";
import Image from "next/image";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { Loader2, Lock, Tag, X } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { describedBy, Field, Honeypot, inputClass } from "@/components/forms/field";
import { readTurnstileToken, Turnstile } from "@/components/forms/turnstile";
import { quoteCartAction } from "@/app/actions/cart";
import { QuoteError } from "@/components/cart/cart-view";
import { placeOrderAction } from "@/app/actions/checkout";
import { INDIAN_STATES } from "@/config/india";
import { isWhatsAppOrdering } from "@/config/site";
import { cart, useCart } from "@/lib/cart/store";
import { formatINR } from "@/lib/format";
import { customerSchema } from "@/lib/schemas/order";
import type { CartQuote } from "@/server/catalog";

type FormIn = z.input<typeof customerSchema> & { website?: string };
type FormOut = z.output<typeof customerSchema>;

const whatsappMode = isWhatsAppOrdering();

export function CheckoutForm() {
  const lines = useCart();
  const router = useRouter();
  const mounted = useIsClient();
  const [couponInput, setCouponInput] = useState("");
  const [couponCode, setCouponCode] = useState<string | undefined>();
  const [result, setResult] = useState<{ key: string; quote: CartQuote } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const key = JSON.stringify([lines, couponCode ?? null]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(customerSchema),
    mode: "onTouched",
  });

  useEffect(() => {
    let cancelled = false;
    const [l, c] = JSON.parse(key) as [typeof lines, string | null];
    // Nothing to price. Also avoids a stray action call after `cart.clear()` on a placed order,
    // when the router has already moved to /order/[id] (which doesn't register this action).
    if (l.length === 0) return;
    const t = setTimeout(() => {
      quoteCartAction(l, c ?? undefined).then(
        (quote) => !cancelled && setResult({ key, quote }),
        () => !cancelled && setFailedKey(key),
      );
    }, 100);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [key]);

  const quote = result?.quote;
  const stale = result?.key !== key;

  const onSubmit = handleSubmit(async (customer, event) => {
    setSubmitError(null);
    const form = (event?.target ?? null) as HTMLFormElement | null;
    const website = (form?.elements.namedItem("website") as HTMLInputElement | null)?.value;
    const res = await placeOrderAction({
      customer,
      items: lines,
      couponCode: quote?.coupon?.ok ? quote.coupon.code : undefined,
      website: website || undefined,
      turnstileToken: readTurnstileToken(form),
    });
    if (res.ok) {
      cart.clear();
      router.push(`/order/${res.orderId}`);
      return;
    }
    setSubmitError(res.message);
  });

  if (!mounted) return <div className="h-96 animate-pulse rounded-xl bg-muted" aria-busy="true" />;
  if (lines.length > 0 && failedKey === key && result?.key !== key) return <QuoteError />;

  if (lines.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-10 text-center">
        <p className="text-lg font-medium">Your cart is empty</p>
        <Button asChild className="mt-6">
          <Link href="/shop">Continue shopping</Link>
        </Button>
      </div>
    );
  }

  const err = (name: keyof FormIn) => errors[name]?.message as string | undefined;
  const a11y = (name: keyof FormIn, hint?: string) => ({
    id: `co-${name}`,
    "aria-invalid": Boolean(errors[name]),
    "aria-describedby": describedBy(`co-${name}`, err(name), hint),
  });

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
      <form
        onSubmit={onSubmit}
        noValidate
        className="relative space-y-6"
        aria-describedby="checkout-note"
      >
        <fieldset className="space-y-4 rounded-xl border bg-card p-5">
          <legend className="px-1 font-heading text-xl font-semibold">Delivery details</legend>
          <Field id="co-name" label="Full name" error={err("name")}>
            <input
              {...register("name")}
              {...a11y("name")}
              autoComplete="name"
              className={`${inputClass} h-12`}
            />
          </Field>
          <Field
            id="co-phone"
            label="Mobile number"
            error={err("phone")}
            hint="10-digit number. We'll use it for WhatsApp updates."
          >
            <div className="flex">
              <span className="inline-flex h-12 items-center rounded-l-lg border border-r-0 border-input bg-secondary px-3 text-sm">
                +91
              </span>
              <input
                {...register("phone")}
                {...a11y("phone", "10-digit number. We'll use it for WhatsApp updates.")}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={14}
                className={`${inputClass} h-12 rounded-l-none`}
              />
            </div>
          </Field>
          <Field
            id="co-address"
            label="Address (house no., street, area, landmark)"
            error={err("address")}
          >
            <textarea
              {...register("address")}
              {...a11y("address")}
              rows={3}
              autoComplete="street-address"
              className={`${inputClass} py-2`}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="co-pincode" label="Pincode" error={err("pincode")}>
              <input
                {...register("pincode")}
                {...a11y("pincode")}
                inputMode="numeric"
                maxLength={6}
                autoComplete="postal-code"
                className={`${inputClass} h-12`}
              />
            </Field>
            <Field id="co-city" label="City" error={err("city")}>
              <input
                {...register("city")}
                {...a11y("city")}
                autoComplete="address-level2"
                className={`${inputClass} h-12`}
              />
            </Field>
          </div>
          <Field id="co-state" label="State" error={err("state")}>
            <select
              {...register("state")}
              {...a11y("state")}
              autoComplete="address-level1"
              defaultValue=""
              className={`${inputClass} h-12`}
            >
              <option value="" disabled>
                Select your state
              </option>
              {INDIAN_STATES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <Field id="co-notes" label="Order notes" optional error={err("notes")}>
            <textarea
              {...register("notes", { setValueAs: (v: string) => v || undefined })}
              {...a11y("notes")}
              rows={2}
              placeholder="Delivery instructions, alternate number…"
              className={`${inputClass} py-2`}
            />
          </Field>
          <Honeypot />
        </fieldset>

        <Turnstile />

        <div aria-live="assertive">
          {submitError && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm font-medium text-destructive"
            >
              {submitError}
            </p>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={isSubmitting || stale || !quote?.canCheckout}
        >
          {isSubmitting ? <Loader2 className="animate-spin" aria-hidden /> : <Lock aria-hidden />}
          {isSubmitting
            ? "Placing order…"
            : `${whatsappMode ? "Place order" : "Continue to UPI payment"}${quote ? ` · ${formatINR(quote.totalPaise)}` : ""}`}
        </Button>
        <p id="checkout-note" className="text-xs text-muted-foreground">
          {whatsappMode
            ? "Next, send your order to us on WhatsApp with one tap. We'll confirm availability and share our UPI details in the chat — nothing is charged now."
            : "Next, you'll see a UPI QR code and payment button for the exact amount. Your order is confirmed only after we verify your payment."}{" "}
          We use your details only to deliver and support your order — see our{" "}
          <Link href="/privacy-policy" className="underline">
            privacy policy
          </Link>
          .
        </p>
      </form>

      <aside
        aria-labelledby="co-summary"
        className="h-fit space-y-4 rounded-xl border bg-card p-5 lg:sticky lg:top-24"
      >
        <h2 id="co-summary" className="text-xl font-semibold">
          Order summary
        </h2>
        {!quote ? (
          <div className="h-40 animate-pulse rounded-lg bg-muted" />
        ) : (
          <>
            <ul className="divide-y text-sm">
              {quote.lines.map((l) => (
                <li key={`${l.productId}-${l.variantSku}`} className="flex gap-3 py-3">
                  <div className="relative h-16 w-13 shrink-0 overflow-hidden rounded-md bg-muted">
                    {l.image && (
                      <Image src={l.image.src} alt="" fill sizes="52px" className="object-cover" />
                    )}
                    <span className="absolute -top-1 -right-1 rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                      {l.qty}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{l.name}</p>
                    {l.variantLabel && <p className="text-muted-foreground">{l.variantLabel}</p>}
                    {l.issue && (
                      <p className="font-medium text-destructive">
                        {l.issue === "insufficient_stock"
                          ? `Only ${l.availableStock} left`
                          : "Unavailable"}{" "}
                        —{" "}
                        <Link href="/cart" className="underline">
                          update cart
                        </Link>
                      </p>
                    )}
                  </div>
                  <span className="tabular-nums">{formatINR(l.lineTotalPaise)}</span>
                </li>
              ))}
            </ul>

            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setCouponCode(couponInput.trim().toUpperCase() || undefined);
              }}
            >
              <label htmlFor="co-coupon" className="sr-only">
                Coupon code
              </label>
              <input
                id="co-coupon"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Coupon code"
                autoCapitalize="characters"
                maxLength={32}
                className={`${inputClass} h-11 uppercase`}
              />
              <Button type="submit" variant="outline" size="sm" disabled={!couponInput.trim()}>
                <Tag aria-hidden className="size-4" /> Apply
              </Button>
            </form>
            {quote.coupon && !stale && (
              <p
                role="status"
                className={`flex items-center justify-between text-sm font-medium ${quote.coupon.ok ? "text-success" : "text-destructive"}`}
              >
                {quote.coupon.message}
                <button
                  type="button"
                  className="inline-flex size-9 items-center justify-center rounded-full hover:bg-secondary"
                  onClick={() => {
                    setCouponCode(undefined);
                    setCouponInput("");
                  }}
                  aria-label="Remove coupon"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </p>
            )}

            <dl
              className={`space-y-2 border-t pt-3 text-sm ${stale ? "opacity-60" : ""}`}
              aria-busy={stale}
            >
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">{formatINR(quote.subtotalPaise)}</dd>
              </div>
              {quote.discountPaise > 0 && (
                <div className="flex justify-between text-success">
                  <dt>Discount ({quote.coupon?.code})</dt>
                  <dd className="tabular-nums">−{formatINR(quote.discountPaise)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd className="tabular-nums">
                  {quote.shippingPaise ? formatINR(quote.shippingPaise) : "Free"}
                </dd>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-semibold">
                <dt>{whatsappMode ? "Order total" : "Total to pay via UPI"}</dt>
                <dd className="tabular-nums">{formatINR(quote.totalPaise)}</dd>
              </div>
            </dl>
          </>
        )}
      </aside>
    </div>
  );
}
