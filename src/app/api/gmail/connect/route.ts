import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase-rest";
export async function GET(request: NextRequest) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI, ONON_TOKEN_ENCRYPTION_KEY } = process.env;
  if (process.env.NODE_ENV === "production" && !isSupabaseConfigured()) return NextResponse.json({ error: "Configure the Supabase database before connecting Gmail in production." }, { status: 503 });
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REDIRECT_URI || !ONON_TOKEN_ENCRYPTION_KEY) {
    return NextResponse.json({ error: "Gmail setup is incomplete. Add Google OAuth credentials and the server-side encryption key to your environment settings." }, { status: 503 });
  }
  const state = randomBytes(24).toString("hex");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: GOOGLE_REDIRECT_URI, response_type: "code", scope: "https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send email", access_type: "offline", prompt: "consent", state }).toString();
  const response = NextResponse.redirect(url);
  response.cookies.set("onon_gmail_oauth_state", state, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/api/gmail/callback", maxAge: 600 });
  return response;
}
