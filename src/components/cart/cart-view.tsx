"use client";

import { useEffect, useState } from "react";
import { useIsClient } from "@/lib/use-is-client";
import Image from "next/image";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { quoteCartAction } from "@/app/actions/cart";
import { cart, MAX_QTY, useCart } from "@/lib/cart/store";
import { formatINR } from "@/lib/format";
import type { CartQuote, QuotedLine } from "@/server/catalog";

const ISSUE_TEXT: Record<NonNullable<QuotedLine["issue"]>, (l: QuotedLine) => string> = {
  unavailable: () => "This item is no longer available. Please remove it.",
  out_of_stock: () => "This size/colour just sold out. Please remove it.",
  insufficient_stock: (l) => `Only ${l.availableStock} left — please reduce the quantity.`,
};

export function CartView({ freeShippingThresholdPaise }: { freeShippingThresholdPaise: number }) {
  const lines = useCart();
  const key = JSON.stringify(lines);
  const [result, setResult] = useState<{ key: string; quote: CartQuote } | null>(null);
  const mounted = useIsClient();
  const [failedKey, setFailedKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      quoteCartAction(JSON.parse(key)).then(
        (quote) => {
          if (!cancelled) setResult({ key, quote });
        },
        () => {
          if (!cancelled) setFailedKey(key);
        },
      );
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [key]);

  if (!mounted) return <CartSkeleton />;

  if (lines.length === 0) {
    return (
      <div className="rounded-xl border bg-card p-10 text-center">
        <ShoppingBag className="mx-auto size-10 text-muted-foreground" aria-hidden />
        <p className="mt-4 text-lg font-medium">Your cart is empty</p>
        <p className="mt-1 text-muted-foreground">Explore our kurtis, kurta sets and cosmetics.</p>
        <Button asChild className="mt-6">
          <Link href="/shop">Start shopping</Link>
        </Button>
      </div>
    );
  }

  if (failedKey === key && result?.key !== key) return <QuoteError />;

  const quote = result?.quote;
  const stale = result?.key !== key;
  const remaining = quote
    ? freeShippingThresholdPaise - (quote.subtotalPaise - quote.discountPaise)
    : 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <section aria-labelledby="cart-items-title">
        <h2 id="cart-items-title" className="sr-only">
          Items in your cart
        </h2>
        <ul className="divide-y rounded-xl border bg-card">
          {lines.map((l) => {
            const q = quote?.lines.find(
              (x) => x.productId === l.productId && x.variantSku === l.variantSku,
            );
            return (
              <li key={`${l.productId}-${l.variantSku}`} className="flex gap-4 p-4">
                <div className="relative h-28 w-22 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {q?.image && (
                    <Image
                      src={q.image.src}
                      alt={q.image.alt}
                      fill
                      sizes="88px"
                      className="object-cover"
                    />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  {q ? (
                    q.slug ? (
                      <Link href={`/product/${q.slug}`} className="font-medium hover:text-primary">
                        {q.name}
                      </Link>
                    ) : (
                      <span className="font-medium">{q.name}</span>
                    )
                  ) : (
                    <span className="h-5 w-40 animate-pulse rounded bg-muted" />
                  )}
                  {q?.variantLabel && (
                    <span className="text-sm text-muted-foreground">{q.variantLabel}</span>
                  )}
                  {q && !q.issue && (
                    <span className="text-sm">
                      {formatINR(q.unitPricePaise)}
                      {q.mrpPaise > q.unitPricePaise && (
                        <s className="ml-2 text-muted-foreground">{formatINR(q.mrpPaise)}</s>
                      )}
                    </span>
                  )}
                  {q?.issue && (
                    <p role="alert" className="text-sm font-medium text-destructive">
                      {ISSUE_TEXT[q.issue](q)}
                    </p>
                  )}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                    <div
                      className="flex items-center rounded-full border"
                      role="group"
                      aria-label={`Quantity for ${q?.name ?? "item"}`}
                    >
                      <button
                        type="button"
                        className="inline-flex size-11 items-center justify-center rounded-full hover:bg-secondary disabled:opacity-40"
                        onClick={() => cart.setQty(l.productId, l.variantSku, l.qty - 1)}
                        disabled={l.qty <= 1}
                        aria-label="Decrease quantity"
                      >
                        <Minus className="size-4" aria-hidden />
                      </button>
                      <span className="w-8 text-center tabular-nums" aria-live="polite">
                        {l.qty}
                      </span>
                      <button
                        type="button"
                        className="inline-flex size-11 items-center justify-center rounded-full hover:bg-secondary disabled:opacity-40"
                        onClick={() => cart.setQty(l.productId, l.variantSku, l.qty + 1)}
                        disabled={
                          l.qty >= MAX_QTY || (q !== undefined && l.qty >= q.availableStock)
                        }
                        aria-label="Increase quantity"
                      >
                        <Plus className="size-4" aria-hidden />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      {q && !q.issue && (
                        <span className="font-semibold tabular-nums">
                          {formatINR(q.lineTotalPaise)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => cart.remove(l.productId, l.variantSku)}
                        className="inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive"
                        aria-label={`Remove ${q?.name ?? "item"} from cart`}
                      >
                        <Trash2 className="size-5" aria-hidden />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <aside
        aria-labelledby="summary-title"
        className="h-fit rounded-xl border bg-card p-5 lg:sticky lg:top-24"
      >
        <h2 id="summary-title" className="text-xl font-semibold">
          Order summary
        </h2>
        {quote ? (
          <dl className={`mt-4 space-y-2 text-sm ${stale ? "opacity-60" : ""}`} aria-busy={stale}>
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatINR(quote.subtotalPaise)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Shipping</dt>
              <dd className="tabular-nums">
                {quote.shippingPaise ? formatINR(quote.shippingPaise) : "Free"}
              </dd>
            </div>
            <div className="flex justify-between border-t pt-3 text-base font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatINR(quote.totalPaise)}</dd>
            </div>
          </dl>
        ) : (
          <div className="mt-4 h-24 animate-pulse rounded-lg bg-muted" />
        )}
        {quote && remaining > 0 && (
          <p className="mt-3 rounded-lg bg-accent p-3 text-sm">
            Add <strong>{formatINR(remaining)}</strong> more for free shipping.
          </p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">Have a coupon? Apply it at checkout.</p>
        {quote?.canCheckout && !stale ? (
          <Button asChild size="lg" className="mt-4 w-full">
            <Link href="/checkout">Proceed to checkout</Link>
          </Button>
        ) : (
          <Button size="lg" className="mt-4 w-full" disabled>
            {stale ? "Updating…" : "Proceed to checkout"}
          </Button>
        )}
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Pay securely with any UPI app · Confirm on WhatsApp
        </p>
      </aside>
    </div>
  );
}

/** Shown when the server can't price the cart (network error or server misconfiguration). */
export function QuoteError() {
  return (
    <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-6">
      <p className="font-semibold text-destructive">We couldn&apos;t load your latest prices.</p>
      <p className="mt-1 text-sm">
        Please refresh the page in a moment. If it keeps happening, message us on WhatsApp and
        we&apos;ll help you place your order.
      </p>
      <Button
        type="button"
        variant="outline"
        className="mt-4"
        onClick={() => window.location.reload()}
      >
        Refresh
      </Button>
    </div>
  );
}

function CartSkeleton() {
  return (
    <div
      className="grid gap-8 lg:grid-cols-[1fr_22rem]"
      aria-busy="true"
      aria-label="Loading your cart"
    >
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
