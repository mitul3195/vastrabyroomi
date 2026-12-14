"use client";

import { useRef, useState, useTransition } from "react";
import { Check, Minus, Plus, Ruler } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { isPlaceholder, siteConfig } from "@/config/site";
import { cart, MAX_QTY } from "@/lib/cart/store";
import type { ProductColor, ProductShade, ProductVariant, Size } from "@/lib/schemas/product";
import { cn } from "@/lib/utils";
import { buildWaMeUrl } from "@/lib/whatsapp";
import { useSelection } from "./selection";
import { gaItem, track } from "@/lib/analytics";

export type PurchaseProduct = {
  id: string;
  name: string;
  url: string;
  isCosmetic: boolean;
  category: string;
  pricePaise: number;
  sizes: Size[];
  colors: ProductColor[];
  shades: ProductShade[];
  variants: ProductVariant[];
};

const LOW = 3;

export function PurchasePanel({ product }: { product: PurchaseProduct }) {
  const { swatch, size, setSwatch, setSize } = useSelection();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [sizeMissing, setSizeMissing] = useState(false);
  const [goingToCheckout, startCheckout] = useTransition();
  const sizeRef = useRef<HTMLFieldSetElement>(null);

  const swatches = product.isCosmetic ? product.shades : product.colors;
  const swatchKey = product.isCosmetic ? "shade" : "color";
  const swatchName = swatches.find((s) => s.slug === swatch)?.name;

  const variantFor = (sz?: string) =>
    product.variants.find(
      (v) => (!swatch || v[swatchKey] === swatch) && (product.sizes.length === 0 || v.size === sz),
    );
  const variant = product.sizes.length ? (size ? variantFor(size) : undefined) : variantFor();
  const swatchHasStock = (slug: string) =>
    product.variants.some((v) => v[swatchKey] === slug && v.stock > 0);
  const maxQty = Math.min(MAX_QTY, variant?.stock ?? MAX_QTY);
  const allSoldOut = product.variants.every((v) => v.stock <= 0);

  function selectedLabel() {
    return [size && `Size ${size}`, swatchName].filter(Boolean).join(", ");
  }

  function add(): boolean {
    setAdded(false);
    if (product.sizes.length && !size) {
      setError("Please select a size.");
      setSizeMissing(true);
      // The message sits below the buttons — on a phone it can be off-screen. Bring the size
      // picker into view and focus the first available size so the shopper sees what to do.
      const fieldset = sizeRef.current;
      if (fieldset) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        fieldset.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
        fieldset.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus({
          preventScroll: true,
        });
      }
      return false;
    }
    if (!variant || variant.stock <= 0) {
      setError("This option is out of stock. Please choose another.");
      return false;
    }
    if (!cart.add({ productId: product.id, variantSku: variant.sku, qty: Math.min(qty, maxQty) })) {
      setError("Your cart is full. Please check out or remove an item first.");
      return false;
    }
    setError(null);
    setAdded(true);
    track("add_to_cart", {
      value: (product.pricePaise * qty) / 100,
      items: [
        gaItem({
          id: variant.sku,
          name: product.name,
          category: product.category,
          pricePaise: product.pricePaise,
          variant: selectedLabel(),
          qty,
        }),
      ],
    });
    return true;
  }

  const askText = `Hi ${siteConfig.name}, I have a question about "${product.name}"${
    selectedLabel() ? ` (${selectedLabel()})` : ""
  }: ${product.url}`;
  const askHref = isPlaceholder(siteConfig.contact.whatsappNumber)
    ? "/contact"
    : buildWaMeUrl(siteConfig.contact.whatsappNumber, askText);

  return (
    <div className="space-y-6">
      {swatches.length > 0 && (
        <fieldset>
          <legend className="text-sm font-medium">
            {product.isCosmetic ? "Shade" : "Colour"}:{" "}
            <span className="font-normal text-muted-foreground">{swatchName ?? "Select"}</span>
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {swatches.map((s) => {
              const inStock = swatchHasStock(s.slug);
              const selected = swatch === s.slug;
              return (
                <label
                  key={s.slug}
                  title={s.name}
                  className={cn(
                    "relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                    selected ? "border-primary" : "border-transparent",
                  )}
                >
                  <input
                    type="radio"
                    name="swatch"
                    value={s.slug}
                    checked={selected}
                    onChange={() => {
                      setSwatch(s.slug);
                      setError(null);
                    }}
                    className="sr-only"
                    aria-label={`${s.name}${inStock ? "" : " (sold out)"}`}
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "size-8 rounded-full border border-foreground/20",
                      !inStock && "opacity-40",
                    )}
                    style={{ backgroundColor: s.hex }}
                  />
                  {selected && (
                    <Check
                      aria-hidden
                      className="absolute size-4 text-white mix-blend-difference"
                    />
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      {product.sizes.length > 0 && (
        <fieldset
          ref={sizeRef}
          aria-describedby={sizeMissing ? "size-error" : undefined}
          className={cn("rounded-xl", sizeMissing && "-mx-2 p-2 ring-2 ring-destructive")}
        >
          <div className="flex items-center justify-between">
            <legend className="text-sm font-medium">
              Size:{" "}
              {sizeMissing ? (
                <span id="size-error" className="font-medium text-destructive">
                  Please select a size
                </span>
              ) : (
                <span className="font-normal text-muted-foreground">{size ?? "Select"}</span>
              )}
            </legend>
            <a
              href="#size-chart"
              className="inline-flex min-h-11 items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
            >
              <Ruler className="size-4" aria-hidden />
              Size chart
            </a>
          </div>
          <div className="mt-1 flex flex-wrap gap-2">
            {product.sizes.map((s) => {
              const v = variantFor(s);
              const soldOut = !v || v.stock <= 0;
              return (
                <label
                  key={s}
                  className={cn(
                    "inline-flex min-h-11 min-w-12 cursor-pointer items-center justify-center rounded-full border px-3 text-sm font-medium has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring",
                    soldOut && "cursor-not-allowed text-muted-foreground line-through opacity-60",
                  )}
                >
                  <input
                    type="radio"
                    name="size"
                    value={s}
                    checked={size === s}
                    disabled={soldOut}
                    onChange={() => {
                      setSize(s);
                      setError(null);
                      setSizeMissing(false);
                      setQty(1);
                    }}
                    className="sr-only"
                    aria-label={`Size ${s}${soldOut ? " (sold out)" : ""}`}
                  />
                  {s}
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <p className="text-sm" aria-live="polite">
        {allSoldOut ? (
          <span className="font-medium text-destructive">Out of stock</span>
        ) : variant ? (
          variant.stock <= 0 ? (
            <span className="font-medium text-destructive">This option is out of stock</span>
          ) : variant.stock <= LOW ? (
            <span className="font-medium text-gold-text">
              Only {variant.stock} left — order soon
            </span>
          ) : (
            <span className="font-medium text-success">In stock</span>
          )
        ) : (
          <span className="text-muted-foreground">
            Select {product.sizes.length ? "a size" : "an option"} to see availability
          </span>
        )}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-full border" role="group" aria-label="Quantity">
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full hover:bg-secondary disabled:opacity-40"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={qty <= 1}
            aria-label="Decrease quantity"
          >
            <Minus className="size-4" aria-hidden />
          </button>
          <span className="w-8 text-center tabular-nums" aria-live="polite">
            {qty}
          </span>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full hover:bg-secondary disabled:opacity-40"
            onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
            disabled={qty >= maxQty}
            aria-label="Increase quantity"
          >
            <Plus className="size-4" aria-hidden />
          </button>
        </div>
        <Button size="lg" className="flex-1" onClick={add} disabled={allSoldOut}>
          Add to cart
        </Button>
      </div>
      <Button
        size="lg"
        variant="outline"
        className="w-full"
        disabled={allSoldOut || goingToCheckout}
        aria-busy={goingToCheckout}
        onClick={() => {
          // The transition keeps "pending" true until the checkout page has rendered, so a slow
          // connection shows progress instead of a button that seems to do nothing.
          if (add()) startCheckout(() => router.push("/checkout"));
        }}
      >
        {goingToCheckout ? "Opening checkout…" : "Buy now"}
      </Button>

      <div aria-live="assertive" className="min-h-6 text-sm">
        {error && <p className="font-medium text-destructive">{error}</p>}
        {added && (
          <p className="flex items-center gap-2 font-medium text-success">
            <Check className="size-4" aria-hidden /> Added to cart.{" "}
            <Link href="/cart" className="text-primary underline">
              View cart
            </Link>
          </p>
        )}
      </div>

      <Button asChild variant="whatsapp" size="lg" className="w-full">
        <a href={askHref} target="_blank" rel="noopener">
          <WhatsAppIcon className="size-5" />
          Ask on WhatsApp
        </a>
      </Button>
    </div>
  );
}
