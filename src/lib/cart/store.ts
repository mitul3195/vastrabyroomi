"use client";

import { useSyncExternalStore } from "react";

/**
 * Client cart: references only ({productId, variantSku, qty}) in localStorage — never prices.
 * Prices and stock are always fetched from the server (quoteCart), which re-validates with Zod.
 * Validation here is hand-written to keep zod out of the shared client bundle. Syncs across tabs.
 */
export type CartLine = { productId: string; variantSku: string; qty: number };

const KEY = "vbr-cart-v1";
export const MAX_QTY = 10;
export const MAX_LINES = 20;

const EMPTY: CartLine[] = [];
let cache: CartLine[] | null = null;
const listeners = new Set<() => void>();

function isLine(v: unknown): v is CartLine {
  if (!v || typeof v !== "object") return false;
  const l = v as Record<string, unknown>;
  return (
    typeof l.productId === "string" &&
    l.productId.length > 0 &&
    l.productId.length <= 64 &&
    typeof l.variantSku === "string" &&
    l.variantSku.length >= 3 &&
    l.variantSku.length <= 64 &&
    Number.isInteger(l.qty) &&
    (l.qty as number) >= 1 &&
    (l.qty as number) <= MAX_QTY
  );
}

function read(): CartLine[] {
  if (cache) return cache;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(raw) ? raw.filter(isLine).slice(0, MAX_LINES) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(lines: CartLine[]) {
  cache = lines;
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    // storage full / private mode: keep the in-memory cart for this tab
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const same = (a: CartLine, productId: string, sku: string) =>
  a.productId === productId && a.variantSku === sku;

export const cart = {
  get: read,
  /** Returns false when the cart is full (MAX_LINES distinct items). */
  add(line: CartLine): boolean {
    const lines = [...read()];
    const i = lines.findIndex((l) => same(l, line.productId, line.variantSku));
    if (i >= 0) lines[i] = { ...lines[i]!, qty: Math.min(MAX_QTY, lines[i]!.qty + line.qty) };
    else if (lines.length < MAX_LINES) lines.push({ ...line, qty: Math.min(MAX_QTY, line.qty) });
    else return false;
    write(lines);
    return true;
  },
  setQty(productId: string, variantSku: string, qty: number) {
    write(
      read().map((l) =>
        same(l, productId, variantSku) ? { ...l, qty: Math.max(1, Math.min(MAX_QTY, qty)) } : l,
      ),
    );
  },
  remove(productId: string, variantSku: string) {
    write(read().filter((l) => !same(l, productId, variantSku)));
  },
  clear() {
    write([]);
  },
};

/** Reactive cart lines. Server snapshot is empty, so SSR markup never depends on storage. */
export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function useCartCount(): number {
  return useCart().reduce((n, l) => n + l.qty, 0);
}
