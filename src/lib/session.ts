import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "onon_session";
const SESSION_SECONDS = 60 * 60 * 12;

function sessionSecret() {
  const secret = process.env.ONON_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("ONON_SESSION_SECRET must contain at least 32 characters.");
  return secret;
}

export function createSessionToken(now = Date.now()) {
  const payload = String(now + SESSION_SECONDS * 1000);
  const signature = createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
  return payload + "." + signature;
}

export function isValidSessionToken(token?: string, now = Date.now()) {
  if (!token) return false;
  const [expires, signature, extra] = token.split(".");
  if (!expires || !signature || extra || !/^\\d+$/.test(expires) || Number(expires) <= now) return false;
  try {
    const expected = createHmac("sha256", sessionSecret()).update(expires).digest();
    const actual = Buffer.from(signature, "base64url");
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function isLocalDevelopmentBypass() {
  return process.env.NODE_ENV !== "production" && !process.env.ONON_ADMIN_PASSWORD;
}
