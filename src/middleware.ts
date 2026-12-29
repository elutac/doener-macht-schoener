import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import { authSecret } from "@/lib/authSecret";

/**
 * Access model:
 *  - All pages are public (read-only view) except the ones that create/edit data.
 *  - Read-only API GETs are public; every mutating API call needs a session.
 *    (Route handlers check the session again themselves.)
 */
const COOKIE_NAME = "doener_session";

const AUTH_ONLY_PAGES = [/^\/account\/?$/, /^\/groups\/?$/, /^\/ratings\/new\/?$/, /^\/shops\/new\/?$/, /^\/shops\/discover\/?$/, /^\/shops\/[^/]+\/edit\/?$/];
// /api/health is polled by Coolify/Docker and uptime monitors without a session.
const PUBLIC_API = [/^\/api\/auth\/(login|logout|invite|join)$/, /^\/api\/health$/];
const PUBLIC_API_GET = [
  /^\/api\/shops(\/[^/]+)?$/,
  /^\/api\/cities$/,
  /^\/api\/photos\/file\/[^/]+$/,
];

/**
 * Signature check only. Whether the session was revoked (password changed,
 * account deleted) needs the DB: getCurrentUser() in pages and route handlers.
 */
async function isValid(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    await jwtVerify(token, authSecret());
    return true;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const authed = () => isValid(req.cookies.get(COOKIE_NAME)?.value);

  if (pathname.startsWith("/api")) {
    if (PUBLIC_API.some((r) => r.test(pathname))) return NextResponse.next();
    if (req.method === "GET" && PUBLIC_API_GET.some((r) => r.test(pathname))) return NextResponse.next();
    if (await authed()) return NextResponse.next();
    return NextResponse.json({ error: "Bitte anmelden" }, { status: 401 });
  }

  if (AUTH_ONLY_PAGES.some((r) => r.test(pathname)) && !(await authed())) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("from", pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest).*)"],
};
