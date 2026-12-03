import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE } from "@/lib/session";

function sameSecret(a: string, b: string) { const left = Buffer.from(a); const right = Buffer.from(b); return left.length === right.length && timingSafeEqual(left, right); }

export async function POST(request: NextRequest) {
  const expected = process.env.ONON_ADMIN_PASSWORD;
  if (!expected || !process.env.ONON_SESSION_SECRET || process.env.ONON_SESSION_SECRET.length < 32) return NextResponse.json({ error: "Authentication is not configured. Set ONON_ADMIN_PASSWORD and ONON_SESSION_SECRET." }, { status: 503 });
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  let password = "";
  try { password = String((await request.json()).password || ""); } catch { return NextResponse.json({ error: "Enter your password." }, { status: 400 }); }
  if (!sameSecret(password, expected)) return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(SESSION_COOKIE, createSessionToken(), { httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: 60 * 60 * 12 });
  return response;
}
