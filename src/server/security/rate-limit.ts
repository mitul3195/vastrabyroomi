import "server-only";
import { headers } from "next/headers";
import { serverEnv } from "../env";
import { hashIp } from "./crypto";

/**
 * Fixed-window rate limiter. Uses Upstash Redis (REST) when configured so limits are shared
 * across serverless instances; otherwise an in-memory window (per instance — fine for dev and
 * a single server, best-effort on Vercel). Fails OPEN if Redis is unreachable, so an outage
 * never blocks real customers.
 */
export const LIMITS = {
  placeOrder: { limit: 5, windowSec: 600 },
  submitPayment: { limit: 10, windowSec: 600 },
  phonepeStart: { limit: 10, windowSec: 600 },
  /** Order page polls every few seconds after returning from PhonePe. */
  phonepeStatus: { limit: 120, windowSec: 600 },
  phonepeReturn: { limit: 30, windowSec: 600 },
  lookup: { limit: 10, windowSec: 900 },
  lookupPerOrder: { limit: 5, windowSec: 900 },
  coupon: { limit: 20, windowSec: 600 },
  inquiry: { limit: 5, windowSec: 600 },
  cartQuote: { limit: 120, windowSec: 600 },
  adminLogin: { limit: 5, windowSec: 900 },
} as const;

export type LimitName = keyof typeof LIMITS;
export type RateLimitResult = { ok: boolean; remaining: number; retryAfterSec: number };

const g = globalThis as typeof globalThis & {
  __vbrRate?: Map<string, { count: number; resetAt: number }>;
};
const memory = (g.__vbrRate ??= new Map());

async function hitRedis(key: string, windowSec: number): Promise<number | null> {
  const url = serverEnv.UPSTASH_REDIS_REST_URL;
  const token = serverEnv.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  try {
    const res = await fetch(`${url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(windowSec), "NX"],
      ]),
      cache: "no-store",
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) throw new Error(`Upstash ${res.status}`);
    const data = (await res.json()) as { result?: number }[];
    return Number(data[0]?.result ?? 0);
  } catch (err) {
    console.error("[rate-limit] Redis unavailable, failing open:", err);
    return 0;
  }
}

function hitMemory(key: string, windowSec: number): number {
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    if (memory.size > 10_000) {
      for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
    }
    return 1;
  }
  entry.count++;
  return entry.count;
}

export async function rateLimit(name: LimitName, identifier: string): Promise<RateLimitResult> {
  const { limit, windowSec } = LIMITS[name];
  const window = Math.floor(Date.now() / 1000 / windowSec);
  const key = `rl:${name}:${identifier}:${window}`;
  const count = (await hitRedis(key, windowSec)) ?? hitMemory(key, windowSec);
  const retryAfterSec = windowSec - (Math.floor(Date.now() / 1000) % windowSec);
  return { ok: count <= limit, remaining: Math.max(0, limit - count), retryAfterSec };
}

/** Best-effort client IP (Vercel sets x-forwarded-for / x-real-ip). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Rate-limit by hashed client IP. */
export async function rateLimitByIp(name: LimitName): Promise<RateLimitResult> {
  return rateLimit(name, hashIp(await clientIp()));
}

export function retryMessage(r: RateLimitResult): string {
  const mins = Math.max(1, Math.ceil(r.retryAfterSec / 60));
  return `Too many attempts. Please try again in ${mins} minute${mins === 1 ? "" : "s"}, or message us on WhatsApp.`;
}
