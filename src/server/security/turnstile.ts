import "server-only";
import { serverEnv } from "../env";
import { clientIp } from "./rate-limit";

/**
 * Optional Cloudflare Turnstile check. When TURNSTILE_SECRET_KEY is not set, verification is
 * skipped (honeypot + rate limiting still apply).
 */
export function turnstileEnabled(): boolean {
  return Boolean(serverEnv.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

export async function verifyTurnstile(token: string | undefined): Promise<boolean> {
  if (!turnstileEnabled()) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({
      secret: serverEnv.TURNSTILE_SECRET_KEY!,
      response: token,
      remoteip: await clientIp(),
    });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (err) {
    console.error("[turnstile] verification failed:", err);
    return false;
  }
}
