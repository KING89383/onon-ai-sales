import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isLocalDevelopmentBypass, isValidSessionToken, SESSION_COOKIE } from "@/lib/session";

function isAuthorisedInboxCron(request: NextRequest) {
  const expected = process.env.ONON_CRON_SECRET;
  const supplied = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!expected || expected.length < 32 || !supplied) return false;
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes);
}

export function guardCommunicationsRequest(request: NextRequest, requireOrigin = false, allowInboxCron = false) {
  const cronAuthorised = allowInboxCron && isAuthorisedInboxCron(request);
  if (!cronAuthorised && !isLocalDevelopmentBypass() && !isValidSessionToken(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }
  if (requireOrigin && !cronAuthorised) {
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
