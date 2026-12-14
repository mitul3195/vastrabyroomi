import "server-only";
import { cookies } from "next/headers";
import { serverEnv } from "../env";
import { signToken, verifyToken } from "./crypto";

/**
 * Signed, httpOnly cookie listing the Order IDs this browser may view (the customer who placed
 * the order, or who verified Order ID + phone). Without it, order pages ask for the phone number.
 */
const COOKIE = "vbr_orders";
const MAX_IDS = 10;
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

type Payload = { ids: string[]; exp: number };

async function readPayload(): Promise<Payload | null> {
  const p = verifyToken<Payload>((await cookies()).get(COOKIE)?.value);
  return p && Array.isArray(p.ids) && p.exp > Date.now() ? p : null;
}

export async function hasOrderAccess(orderId: string): Promise<boolean> {
  return (await readPayload())?.ids.includes(orderId) ?? false;
}

/** Must be called from a Server Action or Route Handler (cookies are writable there only). */
export async function grantOrderAccess(orderId: string): Promise<void> {
  const ids = [orderId, ...((await readPayload())?.ids ?? []).filter((id) => id !== orderId)].slice(
    0,
    MAX_IDS,
  );
  (await cookies()).set(
    COOKIE,
    signToken({ ids, exp: Date.now() + MAX_AGE * 1000 } satisfies Payload),
    {
      httpOnly: true,
      secure: serverEnv.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: MAX_AGE,
    },
  );
}
