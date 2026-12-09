import { NextRequest, NextResponse } from "next/server";
import { isLocalDevelopmentBypass, isValidSessionToken, SESSION_COOKIE } from "@/lib/session";

export function guardCommunicationsRequest(request: NextRequest, requireOrigin = false) {
  if (!isLocalDevelopmentBypass() && !isValidSessionToken(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }
  if (requireOrigin) {
    const origin = request.headers.get("origin");
    try {
      if (!origin || new URL(origin).origin !== request.nextUrl.origin) {
        return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }
  }
  return null;
}

export function normaliseEmail(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function validEmail(value: string) {
  return value.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
}
