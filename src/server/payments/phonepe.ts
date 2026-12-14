import "server-only";
import { createHash } from "node:crypto";
import { isWhatsAppOrdering } from "@/config/site";
import { serverEnv } from "../env";
import { safeEqual } from "../security/crypto";

/**
 * PhonePe Payment Gateway — Standard Checkout v2 (OAuth), plain HTTP, no SDK.
 * Docs: developer.phonepe.com/payment-gateway/website-integration/standard-checkout/api-integration/api-reference
 *
 * NEVER trust a redirect or webhook body for payment state: always confirm with `getOrderStatus()`.
 */

const HOSTS = {
  sandbox: {
    token: "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token",
    pg: "https://api-preprod.phonepe.com/apis/pg-sandbox",
  },
  production: {
    token: "https://api.phonepe.com/apis/identity-manager/v1/oauth/token",
    pg: "https://api.phonepe.com/apis/pg",
  },
} as const;

export type PhonePeConfig = {
  env: "sandbox" | "production";
  clientId: string;
  clientSecret: string;
  clientVersion: string;
  webhookUsername?: string;
  webhookPassword?: string;
};

export type PhonePeDeps = { config?: PhonePeConfig; fetch?: typeof fetch; now?: () => number };

export function phonePeConfig(): PhonePeConfig | null {
  const e = serverEnv;
  if (!e.PHONEPE_CLIENT_ID || !e.PHONEPE_CLIENT_SECRET) return null;
  return {
    env: e.PHONEPE_ENV,
    clientId: e.PHONEPE_CLIENT_ID,
    clientSecret: e.PHONEPE_CLIENT_SECRET,
    clientVersion: e.PHONEPE_CLIENT_VERSION,
    webhookUsername: e.PHONEPE_WEBHOOK_USERNAME,
    webhookPassword: e.PHONEPE_WEBHOOK_PASSWORD,
  };
}

/** Gateway on only in "online" ordering mode with keys configured. */
export const phonePeEnabled = () => !isWhatsAppOrdering() && phonePeConfig() !== null;

export class PhonePeError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "PhonePeError";
  }
}

function resolve(deps: PhonePeDeps) {
  const config = deps.config ?? phonePeConfig();
  if (!config) throw new PhonePeError("PhonePe is not configured.");
  return { config, fetch: deps.fetch ?? fetch, now: deps.now ?? Date.now };
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return { message: text.slice(0, 200) };
  }
}

// ---------- OAuth token (cached per process until shortly before expiry) ----------
let cached: { key: string; token: string; expiresAtMs: number } | null = null;

/** Test hook. */
export function resetPhonePeTokenCache() {
  cached = null;
}

export async function getAccessToken(deps: PhonePeDeps = {}): Promise<string> {
  const { config, fetch: f, now } = resolve(deps);
  const key = `${config.env}:${config.clientId}`;
  if (cached && cached.key === key && cached.expiresAtMs - 60_000 > now()) return cached.token;

  const res = await f(HOSTS[config.env].token, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_version: config.clientVersion,
      client_secret: config.clientSecret,
      grant_type: "client_credentials",
    }),
    cache: "no-store",
  });
  const body = await readJson(res);
  const token = typeof body.access_token === "string" ? body.access_token : null;
  if (!res.ok || !token) {
    throw new PhonePeError(
      `PhonePe auth failed (${res.status}): ${String(body.message ?? body.code ?? "no token")}`,
      res.status,
      typeof body.code === "string" ? body.code : undefined,
    );
  }
  // `expires_at` is epoch seconds per the docs; fall back to 15 minutes if absent.
  const expiresAt = Number(body.expires_at);
  const expiresAtMs =
    Number.isFinite(expiresAt) && expiresAt > 0
      ? expiresAt < 1e12
        ? expiresAt * 1000
        : expiresAt
      : now() + 15 * 60_000;
  cached = { key, token, expiresAtMs };
  return token;
}

async function authed(
  deps: PhonePeDeps,
  path: string,
  init: { method: "GET" | "POST"; body?: unknown },
): Promise<{ res: Response; body: Record<string, unknown> }> {
  const { config, fetch: f } = resolve(deps);
  const call = async () =>
    f(`${HOSTS[config.env].pg}${path}`, {
      method: init.method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `O-Bearer ${await getAccessToken(deps)}`,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
  let res = await call();
  if (res.status === 401) {
    // Token revoked/expired early — refresh once.
    resetPhonePeTokenCache();
    res = await call();
  }
  return { res, body: await readJson(res) };
}

// ---------- Create payment ----------
export type CreatePaymentInput = {
  /** Our unique attempt ID: max 63 chars, letters/digits plus `_` and `-`. */
  merchantOrderId: string;
  amountPaise: number;
  redirectUrl: string;
  /** Seconds, 300–3600. */
  expireAfterSec?: number;
  /** Customer mobile (10 digits) to prefill the PhonePe login. */
  phone?: string;
  /** Shown in PhonePe's dashboard (udf1). */
  note?: string;
};

export const MERCHANT_ORDER_ID_RE = /^[A-Za-z0-9_-]{1,63}$/;

export async function createPayment(
  input: CreatePaymentInput,
  deps: PhonePeDeps = {},
): Promise<{ checkoutUrl: string; phonePeOrderId: string; expireAt?: number }> {
  if (!MERCHANT_ORDER_ID_RE.test(input.merchantOrderId))
    throw new PhonePeError("Invalid merchantOrderId.");
  if (!Number.isInteger(input.amountPaise) || input.amountPaise < 100)
    throw new PhonePeError("Amount must be at least ₹1.");

  const { res, body } = await authed(deps, "/checkout/v2/pay", {
    method: "POST",
    body: {
      merchantOrderId: input.merchantOrderId,
      amount: input.amountPaise,
      expireAfter: Math.min(3600, Math.max(300, input.expireAfterSec ?? 1200)),
      ...(input.note ? { metaInfo: { udf1: input.note.slice(0, 256) } } : {}),
      ...(input.phone ? { prefillUserLoginDetails: { phoneNumber: input.phone } } : {}),
      paymentFlow: {
        type: "PG_CHECKOUT",
        merchantUrls: { redirectUrl: input.redirectUrl },
        // UPI only (QR, intent to UPI apps, and collect request).
        paymentModeConfig: {
          version: "V2",
          enabledPaymentModes: [{ type: "UPI", flows: ["INTENT", "COLLECT", "QR"] }],
        },
      },
    },
  });
  const checkoutUrl = typeof body.redirectUrl === "string" ? body.redirectUrl : null;
  if (!res.ok || !checkoutUrl) {
    throw new PhonePeError(
      `PhonePe create payment failed (${res.status}): ${String(body.message ?? body.code ?? "")}`,
      res.status,
      typeof body.code === "string" ? body.code : undefined,
    );
  }
  return {
    checkoutUrl,
    phonePeOrderId: String(body.orderId ?? ""),
    expireAt: typeof body.expireAt === "number" ? body.expireAt : undefined,
  };
}

// ---------- Order status ----------
export type PhonePeState = "PENDING" | "COMPLETED" | "FAILED";

export type PhonePeStatus = {
  state: PhonePeState;
  amountPaise: number;
  /** From the completed (or latest) attempt. */
  transactionId?: string;
  utr?: string;
  paymentMode?: string;
  errorCode?: string;
};

type PaymentDetail = {
  transactionId?: unknown;
  paymentMode?: unknown;
  state?: unknown;
  errorCode?: unknown;
  rail?: { utr?: unknown } | null;
};

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export function parseOrderStatus(body: Record<string, unknown>): PhonePeStatus {
  const state = body.state;
  if (state !== "PENDING" && state !== "COMPLETED" && state !== "FAILED")
    throw new PhonePeError(`Unexpected PhonePe state: ${String(state)}`);
  const details = Array.isArray(body.paymentDetails)
    ? (body.paymentDetails as PaymentDetail[])
    : [];
  const chosen =
    details.find((d) => d.state === "COMPLETED") ?? (details.length ? details.at(-1) : undefined);
  return {
    state,
    amountPaise: Number(body.amount),
    transactionId: str(chosen?.transactionId),
    utr: str(chosen?.rail?.utr),
    paymentMode: str(chosen?.paymentMode),
    errorCode: str(body.errorCode) ?? str(chosen?.errorCode),
  };
}

/** null when PhonePe has no such order (never created / wrong environment). */
export async function getOrderStatus(
  merchantOrderId: string,
  deps: PhonePeDeps = {},
): Promise<PhonePeStatus | null> {
  if (!MERCHANT_ORDER_ID_RE.test(merchantOrderId)) return null;
  const { res, body } = await authed(
    deps,
    `/checkout/v2/order/${encodeURIComponent(merchantOrderId)}/status?details=true`,
    { method: "GET" },
  );
  if (body.code === "INVALID_MERCHANT_ORDER_ID") return null;
  if (!res.ok)
    throw new PhonePeError(
      `PhonePe status failed (${res.status}): ${String(body.message ?? body.code ?? "")}`,
      res.status,
      typeof body.code === "string" ? body.code : undefined,
    );
  return parseOrderStatus(body);
}

// ---------- Webhook auth ----------
/**
 * PhonePe sends `Authorization: <SHA256(username:password)>` (hex) for SHA-method webhooks.
 * The docs don't show the exact format, so accept the hex digest with an optional "SHA256 " prefix,
 * case-insensitively. Returns false when webhook credentials aren't configured.
 */
export function verifyWebhookAuthorization(
  header: string | null,
  deps: Pick<PhonePeDeps, "config"> = {},
): boolean {
  const config = deps.config ?? phonePeConfig();
  if (!config?.webhookUsername || !config.webhookPassword || !header) return false;
  const expected = createHash("sha256")
    .update(`${config.webhookUsername}:${config.webhookPassword}`)
    .digest("hex");
  const got = header
    .trim()
    .replace(/^sha256[\s=:]+/i, "")
    .toLowerCase();
  return safeEqual(got, expected);
}
