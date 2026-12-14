import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "../env";

const warned = new Set<string>();

/** Secrets are mandatory in production; dev/test get an obvious insecure fallback. */
function secretFor(name: "ORDER_ACCESS_SECRET" | "PHONE_HASH_SALT"): string {
  const value = serverEnv[name];
  if (value) return value;
  if (serverEnv.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error(`${name} must be set in production`);
  }
  if (!warned.has(name)) {
    warned.add(name);
    if (serverEnv.NODE_ENV !== "test")
      console.warn(`[security] ${name} not set — using an insecure dev fallback.`);
  }
  return `insecure-dev-${name}-change-me-0123456789`;
}

function hmac(key: string, data: string): string {
  return createHmac("sha256", key).update(data).digest("base64url");
}

/** Deterministic, salted hash of a normalised 10-digit mobile number (for lookups). */
export function hashPhone(phone10: string): string {
  return hmac(secretFor("PHONE_HASH_SALT"), `phone:${phone10}`);
}

/** Non-reversible short hash of an IP for rate-limit keys (we don't store raw IPs). */
export function hashIp(ip: string): string {
  return hmac(secretFor("PHONE_HASH_SALT"), `ip:${ip}`).slice(0, 22);
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/** `payload.signature` token (payload is base64url JSON). */
export function signToken(payload: unknown): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${hmac(secretFor("ORDER_ACCESS_SECRET"), body)}`;
}

export function verifyToken<T>(token: string | undefined): T | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig || !safeEqual(sig, hmac(secretFor("ORDER_ACCESS_SECRET"), body))) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}
