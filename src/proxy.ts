import { NextResponse, type NextRequest } from "next/server";
import createIntlProxy from "next-intl/middleware";
import { ADMIN_COOKIE, ADMIN_LOGIN_PATH } from "./config/admin";
import { routing } from "./i18n/routing";

const intl = createIntlProxy(routing);

/**
 * Next.js 16 "proxy" (formerly middleware).
 *  - /admin/*: fast-path gate — no session cookie → redirect to login. This is NOT the security
 *    boundary: every admin page/action/route also calls requireAdmin() on the server.
 *  - everything else: next-intl locale routing.
 */
export default function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const res =
      pathname === ADMIN_LOGIN_PATH || req.cookies.has(ADMIN_COOKIE)
        ? NextResponse.next()
        : NextResponse.redirect(new URL(ADMIN_LOGIN_PATH, req.url));
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
  return intl(req);
}

export const config = {
  // Skip API routes, Next internals, feeds, metadata files and anything with a file extension
  // (robots.txt, sitemap.xml, llms.txt, images, ...). /admin IS matched (gate above).
  matcher: [
    "/admin",
    "/admin/:path*",
    "/((?!api|admin|feeds|og/|_next|_vercel|monitoring|.*\\..*).*)",
  ],
};
