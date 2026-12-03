import { NextResponse } from "next/server";
import { gmailAccessToken } from "@/lib/gmail-auth";

export async function GET(request: Request) {
  void request.headers.get("host");
  const cloudStorageReady = process.env.NODE_ENV !== "production" || Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  const configured = Boolean(cloudStorageReady && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI && process.env.ONON_TOKEN_ENCRYPTION_KEY);
  const sendEnabled = process.env.NODE_ENV !== "production" || process.env.GMAIL_SEND_ENABLED === "true";
  if (!configured) return NextResponse.json({ configured: false, connected: false, sendEnabled });
  try {
    const token = await gmailAccessToken();
    if (!token) return NextResponse.json({ configured: true, connected: false, sendEnabled });
    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
    if (!response.ok) return NextResponse.json({ configured: true, connected: false, sendEnabled, error: "Reconnect Gmail to restore access." });
    const profile = await response.json();
    return NextResponse.json({ configured: true, connected: true, sendEnabled, email: profile.emailAddress, messagesTotal: profile.messagesTotal });
  } catch {
    return NextResponse.json({ configured: true, connected: false, sendEnabled, error: "Gmail connection needs attention." });
  }
}
