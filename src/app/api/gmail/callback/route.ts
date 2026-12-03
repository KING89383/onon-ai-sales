import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { saveGmailTokens } from "@/lib/gmail-auth";
export async function GET(request: NextRequest) {
  const state = request.nextUrl.searchParams.get("state") || "";
  const saved = request.cookies.get("onon_gmail_oauth_state")?.value || "";
  const code = request.nextUrl.searchParams.get("code");
  const resultUrl = new URL("/?section=inbox", request.url);
  if (request.nextUrl.searchParams.has("error")) resultUrl.searchParams.set("gmail", "cancelled");
  else {
    const valid = state.length === saved.length && state.length > 0 && timingSafeEqual(Buffer.from(state), Buffer.from(saved));
    if (!valid || !code) resultUrl.searchParams.set("gmail", "state-error");
    else {
      const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env;
      if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI) resultUrl.searchParams.set("gmail", "setup-error");
      else try {
        const response = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ code, client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, redirect_uri: GOOGLE_REDIRECT_URI, grant_type: "authorization_code" }), cache: "no-store",
        });
        const tokens = await response.json();
        if (!response.ok || !tokens.access_token) throw new Error("OAuth exchange failed");
        await saveGmailTokens(tokens);
        resultUrl.searchParams.set("gmail", "connected");
      } catch { resultUrl.searchParams.set("gmail", "connection-error"); }
    }
  }
  const response = NextResponse.redirect(resultUrl);
  response.cookies.delete("onon_gmail_oauth_state");
  return response;
}
