import { NextResponse } from "next/server";
import { gmailAccessToken } from "@/lib/gmail-auth";

type GmailHeader = { name?: string; value?: string };
type GmailPart = {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
  filename?: string;
};

function header(headers: GmailHeader[] = [], name: string) {
  return headers.find((item) => item.name?.toLowerCase() === name.toLowerCase())?.value || "";
}

function decodeBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(normalized, "base64").toString("utf8");
}

function findBody(part?: GmailPart, mimeType = "text/plain"): string {
  if (!part) return "";
  if (part.mimeType === mimeType && part.body?.data) return decodeBase64Url(part.body.data);
  for (const child of part.parts || []) {
    const found = findBody(child, mimeType);
    if (found) return found;
  }
  return "";
}

function cleanHtml(value: string) {
  return value
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, " ")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n/g, "\n\n")
    .trim();
}

function senderAddress(value: string) {
  return value.match(/<([^>]+)>/)?.[1] || value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "";
}

export async function GET() {
  try {
    const token = await gmailAccessToken();
    if (!token) return NextResponse.json({ error: "Connect Gmail first." }, { status: 401 });
    const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=20&labelIds=INBOX", {
      headers: { Authorization: "Bearer " + token }, cache: "no-store",
    });
    const list = await response.json();
    if (!response.ok) return NextResponse.json({ error: "Could not read the inbox." }, { status: response.status });

    const messages = await Promise.all((list.messages || []).slice(0, 20).map(async (item: { id: string }) => {
      const detail = await fetch(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages/" + encodeURIComponent(item.id) + "?format=full",
        { headers: { Authorization: "Bearer " + token }, cache: "no-store" },
      );
      if (!detail.ok) return null;
      const msg = await detail.json();
      const headers = msg.payload?.headers || [];
      const plain = findBody(msg.payload, "text/plain");
      const html = plain ? "" : cleanHtml(findBody(msg.payload, "text/html"));
      const body = (plain || html || msg.snippet || "").trim().slice(0, 12000);
      const from = header(headers, "From");
      return {
        id: msg.id,
        threadId: msg.threadId,
        from,
        senderEmail: senderAddress(from),
        subject: header(headers, "Subject") || "(no subject)",
        date: header(headers, "Date"),
        snippet: msg.snippet || "",
        body,
        unread: (msg.labelIds || []).includes("UNREAD"),
        messageId: header(headers, "Message-ID"),
        references: header(headers, "References"),
      };
    }));
    return NextResponse.json({ messages: messages.filter(Boolean) });
  } catch {
    return NextResponse.json({ error: "Inbox could not be loaded. Check the Gmail connection." }, { status: 500 });
  }
}
