import { NextRequest, NextResponse } from "next/server";
import { isLocalDevelopmentBypass, isValidSessionToken, SESSION_COOKIE } from "@/lib/session";

const publicPaths = ["/login", "/setup", "/demo"];
const publicApiPaths = ["/api/auth/login", "/api/gmail/callback", "/api/communications/process-inbox"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/_next/") || pathname === "/favicon.ico" || pathname === "/robots.txt" || pathname === "/sitemap.xml") return NextResponse.next();
  if (publicPaths.some((path) => pathname === path || pathname.startsWith(path + "/"))) return NextResponse.next();
  if (publicApiPaths.includes(pathname)) return NextResponse.next();
  if (isLocalDevelopmentBypass()) return NextResponse.next();

  if (!process.env.ONON_ADMIN_PASSWORD || !process.env.ONON_SESSION_SECRET || process.env.ONON_SESSION_SECRET.length < 32) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Production authentication is not configured." }, { status: 503 });
    return NextResponse.redirect(new URL("/setup", request.url));
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (isValidSessionToken(token)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const login = new URL("/login", request.url);
  login.searchParams.set("next", pathname);
  return NextResponse.redirect(login);
}

export const config = { matcher: ["/((?!.*\\..*).*)", "/"] };
