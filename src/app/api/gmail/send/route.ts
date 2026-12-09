import { createHash } from "node:crypto";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { gmailAccessToken } from "@/lib/gmail-auth";
import { isLocalDevelopmentBypass, isValidSessionToken, SESSION_COOKIE } from "@/lib/session";
import { isSupabaseConfigured, supabaseRest, workspaceId } from "@/lib/supabase-rest";

function encodeBase64Url(value: string) {
  return Buffer.from(value, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === request.nextUrl.origin;
  } catch {
    return false;
  }
}

async function auditSend(entry: {
  recipientHash: string;
  outcome: "sent" | "failed";
  gmailMessageId?: string;
  errorCode?: string;
}) {
  const record = { ...entry, workspace_id: workspaceId(), created_at: new Date().toISOString() };
  if (isSupabaseConfigured()) {
    await supabaseRest("gmail_send_audit", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(record),
    });
    return;
  }
  if (process.env.NODE_ENV === "production") throw new Error("Cloud send-audit storage is not configured.");
  const directory = path.join(process.cwd(), ".data");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await appendFile(path.join(directory, "gmail-send-audit.jsonl"), JSON.stringify(record) + "\n", { mode: 0o600 });
}

export async function POST(request: NextRequest) {
  if (!isLocalDevelopmentBypass() && !isValidSessionToken(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (process.env.NODE_ENV === "production" && process.env.GMAIL_SEND_ENABLED !== "true") {
    return NextResponse.json({ error: "Gmail sending is disabled until cloud mailbox storage and OAuth have been verified." }, { status: 503 });
  }

  let recipientHash = "";
  let sentMessageId = "";
  let sentThreadId = "";
  try {
    const body = await request.json() as {
      to?: string; subject?: string; message?: string; threadId?: string;
      inReplyTo?: string; references?: string; approvalConfirmed?: boolean;
    };
    const to = (body.to || "").trim();
    const subject = (body.subject || "").trim();
    const message = (body.message || "").trim();
    recipientHash = createHash("sha256").update(to.toLowerCase()).digest("hex");

    if (body.approvalConfirmed !== true) return NextResponse.json({ error: "Review the recipient and full message, then confirm before sending." }, { status: 400 });
    if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(to) || to.includes(",")) return NextResponse.json({ error: "Enter exactly one valid recipient email address." }, { status: 400 });
    if (!subject || /[\r\n]/.test(subject) || subject.length > 250) return NextResponse.json({ error: "Enter a valid email subject." }, { status: 400 });
    if (!message || message.length > 20000) return NextResponse.json({ error: "Email text must be between 1 and 20,000 characters." }, { status: 400 });
    if (body.threadId && !/^[a-zA-Z0-9_-]{1,200}$/.test(body.threadId)) return NextResponse.json({ error: "Invalid Gmail thread reference." }, { status: 400 });
    if (body.inReplyTo && (/[\r\n]/.test(body.inReplyTo) || body.inReplyTo.length > 998)) return NextResponse.json({ error: "Invalid reply reference." }, { status: 400 });
    if (body.references && (/[\r\n]/.test(body.references) || body.references.length > 4000)) return NextResponse.json({ error: "Invalid message references." }, { status: 400 });

    // Sending requires the persistent suppression store. If it is unavailable, fail closed.
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ error: "Email sending is paused until persistent contact-preference storage is configured." }, { status: 503 });
    }
    const preferences = await supabaseRest<Array<{ status: string }>>(
      "workspace_contact_preferences?workspace_id=eq." + encodeURIComponent(workspaceId()) +
      "&email=eq." + encodeURIComponent(to.toLowerCase()) + "&select=status&limit=1"
    );
    if (preferences[0]?.status === "opted_out" || preferences[0]?.status === "blocked") {
      return NextResponse.json({ error: "This recipient is marked as opted out or blocked. Sending is prevented." }, { status: 409 });
    }

    const token = await gmailAccessToken();
    if (!token) return NextResponse.json({ error: "Connect Gmail first and approve the send permission." }, { status: 401 });
    const headers = ["To: " + to, "Subject: " + subject, "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: 8bit"];
    if (body.inReplyTo) headers.push("In-Reply-To: " + body.inReplyTo);
    if (body.references) headers.push("References: " + body.references);
    const raw = encodeBase64Url(headers.join("\r\n") + "\r\n\r\n" + message);
    const payload: Record<string, string> = { raw };
    if (body.threadId) payload.threadId = body.threadId;

    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok) {
      await auditSend({ recipientHash, outcome: "failed", errorCode: String(response.status) });
      return NextResponse.json({ error: result.error?.message || "Gmail could not send this message. Reconnect and approve send permission." }, { status: response.status });
    }
    sentMessageId = String(result.id || "");
    sentThreadId = String(result.threadId || "");
    await auditSend({ recipientHash, outcome: "sent", gmailMessageId: sentMessageId });
    return NextResponse.json({ sent: true, id: sentMessageId, threadId: sentThreadId, audited: true });
  } catch {
    if (sentMessageId) {
      return NextResponse.json({ sent: true, id: sentMessageId, threadId: sentThreadId, audited: false, warning: "Email was sent, but its audit record could not be saved. Do not resend it." });
    }
    return NextResponse.json({ error: "Email could not be sent. Check the Gmail connection and audit-storage configuration." }, { status: 500 });
  }
}
