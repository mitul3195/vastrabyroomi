import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Account, AppwriteException, Query } from "node-appwrite";
import { ADMIN_COOKIE, ADMIN_LOGIN_PATH } from "@/config/admin";
import { createAdminClient, createSessionClient } from "../appwrite/client";
import { serverEnv } from "../env";
import { safeEqual, signToken, verifyToken } from "../security/crypto";

/**
 * Admin authentication. Enforced on the SERVER for every admin page, action and route:
 *   - proxy.ts redirects /admin/* to the login page when the cookie is missing (fast path)
 *   - requireAdmin() validates the session AND membership of the "admins" team
 *
 * appwrite mode: Appwrite email/password session; the session secret lives in an httpOnly cookie.
 * memory mode:   dev-only credentials from ADMIN_DEV_EMAIL / ADMIN_DEV_PASSWORD (signed cookie).
 */
export type AdminUser = { id: string; email: string; name: string };

const SESSION_DAYS = 7;

async function setCookie(value: string, maxAgeSec: number) {
  (await cookies()).set(ADMIN_COOKIE, value, {
    httpOnly: true,
    secure: serverEnv.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: maxAgeSec,
  });
}

async function isTeamMember(userId: string): Promise<boolean> {
  const aw = createAdminClient();
  const res = await aw.teams.listMemberships({
    teamId: aw.adminTeamId,
    queries: [Query.equal("userId", userId), Query.limit(1)],
  });
  return res.memberships.some((m) => m.userId === userId && m.confirm);
}

type DevToken = { typ: "admin"; email: string; exp: number };

function devAuthEnabled(): boolean {
  return (
    serverEnv.DATA_SOURCE === "memory" &&
    Boolean(serverEnv.ADMIN_DEV_EMAIL && serverEnv.ADMIN_DEV_PASSWORD)
  );
}

export type SignInResult = { ok: true } | { ok: false; message: string };
const BAD_CREDENTIALS = "Incorrect email or password, or this account is not an admin.";

export async function signInAdmin(email: string, password: string): Promise<SignInResult> {
  if (serverEnv.DATA_SOURCE === "memory") {
    if (!devAuthEnabled()) {
      return {
        ok: false,
        message:
          "Admin login is not configured. Set ADMIN_DEV_EMAIL and ADMIN_DEV_PASSWORD (memory mode) or use Appwrite.",
      };
    }
    const ok =
      safeEqual(email.toLowerCase(), serverEnv.ADMIN_DEV_EMAIL!.toLowerCase()) &&
      safeEqual(password, serverEnv.ADMIN_DEV_PASSWORD!);
    if (!ok) return { ok: false, message: BAD_CREDENTIALS };
    const maxAge = SESSION_DAYS * 86400;
    await setCookie(
      signToken({
        typ: "admin",
        email: serverEnv.ADMIN_DEV_EMAIL!,
        exp: Date.now() + maxAge * 1000,
      } satisfies DevToken),
      maxAge,
    );
    return { ok: true };
  }

  const aw = createAdminClient();
  try {
    const session = await new Account(aw.client).createEmailPasswordSession({ email, password });
    if (!(await isTeamMember(session.userId))) {
      console.warn(
        `[admin-auth] sign-in refused: user ${session.userId} is not a confirmed admins team member`,
      );
      await aw.users
        .deleteSession({ userId: session.userId, sessionId: session.$id })
        .catch(() => {});
      return { ok: false, message: BAD_CREDENTIALS };
    }
    const maxAge = Math.max(
      60,
      Math.floor((new Date(session.expire).getTime() - Date.now()) / 1000),
    );
    await setCookie(session.secret, Math.min(maxAge, SESSION_DAYS * 86400));
    return { ok: true };
  } catch (e) {
    // Log the real reason server-side (never the password); the user only sees the generic message.
    if (e instanceof AppwriteException) {
      console.warn(`[admin-auth] sign-in refused by Appwrite: ${e.code} ${e.type} — ${e.message}`);
    }
    if (e instanceof AppwriteException && (e.code === 401 || e.code === 400)) {
      return { ok: false, message: BAD_CREDENTIALS };
    }
    if (e instanceof AppwriteException && e.code === 429) {
      return { ok: false, message: "Too many attempts. Please wait a few minutes." };
    }
    throw e;
  }
}

/** Validated admin for this request (memoised per request), or null. */
export const getAdmin = cache(async (): Promise<AdminUser | null> => {
  const value = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!value) return null;

  if (serverEnv.DATA_SOURCE === "memory") {
    if (!devAuthEnabled()) return null;
    const t = verifyToken<DevToken>(value);
    if (!t || t.typ !== "admin" || t.exp < Date.now() || t.email !== serverEnv.ADMIN_DEV_EMAIL)
      return null;
    return { id: "dev-admin", email: t.email, name: "Dev Admin" };
  }

  try {
    const user = await createSessionClient(value).account.get();
    if (!(await isTeamMember(user.$id))) return null;
    return { id: user.$id, email: user.email, name: user.name || user.email };
  } catch {
    return null;
  }
});

/** Use at the top of every admin page, server action and admin route handler. */
export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAdmin();
  if (!admin) redirect(ADMIN_LOGIN_PATH);
  return admin;
}

/** For route handlers: returns null instead of redirecting. */
export async function adminOrNull(): Promise<AdminUser | null> {
  return getAdmin();
}

export async function signOutAdmin(): Promise<void> {
  const jar = await cookies();
  const value = jar.get(ADMIN_COOKIE)?.value;
  if (value && serverEnv.DATA_SOURCE === "appwrite") {
    await createSessionClient(value)
      .account.deleteSession({ sessionId: "current" })
      .catch(() => {});
  }
  jar.delete(ADMIN_COOKIE);
}
