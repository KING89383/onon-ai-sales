import { NextResponse } from "next/server";
import { gmailAccessToken } from "@/lib/gmail-auth";

function encodeBase64Url(value: string) {
  return Buffer.from(value, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" && process.env.GMAIL_SEND_ENABLED !== "true") return NextResponse.json({ error: "Gmail sending is disabled until cloud mailbox storage and OAuth have been verified." }, { status: 503 });
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const body = await request.json() as { to?: string; subject?: string; message?: string; threadId?: string; inReplyTo?: string; references?: string; approvalConfirmed?: boolean };
    const to = (body.to || "").trim();
    const subject = (body.subject || "").trim();
    const message = (body.message || "").trim();
    if (body.approvalConfirmed !== true) return NextResponse.json({ error: "Review the recipient and full message, then confirm before sending." }, { status: 400 });
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to)) return NextResponse.json({ error: "Enter one valid recipient email address." }, { status: 400 });
    if (!subject || /[\r\n]/.test(subject)) return NextResponse.json({ error: "Enter a valid email subject." }, { status: 400 });
    if (!message || message.length > 20000) return NextResponse.json({ error: "Email text must be between 1 and 20,000 characters." }, { status: 400 });
    const token = await gmailAccessToken();
    if (!token) return NextResponse.json({ error: "Connect Gmail first and approve the send permission." }, { status: 401 });
    const headers = ["To: " + to, "Subject: " + subject, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: 8bit"];
    if (body.inReplyTo && !/[\r\n]/.test(body.inReplyTo)) headers.push("In-Reply-To: " + body.inReplyTo);
    if (body.references && !/[\r\n]/.test(body.references)) headers.push("References: " + body.references);
    const raw = encodeBase64Url(headers.join("\r\n") + "\r\n\r\n" + message);
    const payload: Record<string, string> = { raw };
    if (body.threadId && /^[a-zA-Z0-9_-]+$/.test(body.threadId)) payload.threadId = body.threadId;
    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify(payload), cache: "no-store" });
    const result = await response.json();
    if (!response.ok) return NextResponse.json({ error: result.error?.message || "Gmail could not send this message. Reconnect and approve send permission." }, { status: response.status });
    return NextResponse.json({ sent: true, id: result.id, threadId: result.threadId });
  } catch {
    return NextResponse.json({ error: "Email could not be sent. Check the Gmail connection and try again." }, { status: 500 });
  }
}
