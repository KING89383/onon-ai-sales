import { NextRequest, NextResponse } from "next/server";
import { guardCommunicationsRequest, normaliseEmail, validEmail } from "@/lib/communications-guard";
import { isSupabaseConfigured, supabaseRest, workspaceId } from "@/lib/supabase-rest";

type QueueRow = { id: string; gmail_message_id: string; thread_id: string | null; recipient_email: string; subject: string; draft_body: string; status: "draft" | "reviewed" | "dismissed"; created_at: string; expires_at: string };

export async function GET(request: NextRequest) {
  const denied = guardCommunicationsRequest(request);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Connect Supabase and apply migration 0005 to use the persistent reply queue." }, { status: 503 });
  try {
    const rows = await supabaseRest<QueueRow[]>("gmail_reply_queue?workspace_id=eq." + encodeURIComponent(workspaceId()) + "&status=neq.dismissed&expires_at=gt." + encodeURIComponent(new Date().toISOString()) + "&select=id,gmail_message_id,thread_id,recipient_email,subject,draft_body,status,created_at,expires_at&order=created_at.desc&limit=100");
    return NextResponse.json({ drafts: rows });
  } catch {
    return NextResponse.json({ error: "Could not load the reply queue. Confirm migration 0005 is applied." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const denied = guardCommunicationsRequest(request, true);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Connect Supabase and apply migration 0005 to queue reply drafts." }, { status: 503 });
  try {
    const body = await request.json() as { gmailMessageId?: unknown; threadId?: unknown; recipientEmail?: unknown; subject?: unknown; draftBody?: unknown };
    const gmailMessageId = typeof body.gmailMessageId === "string" ? body.gmailMessageId.trim() : "";
    const threadId = typeof body.threadId === "string" ? body.threadId.trim() : "";
    const recipientEmail = normaliseEmail(body.recipientEmail);
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const draftBody = typeof body.draftBody === "string" ? body.draftBody.trim() : "";
    if (!/^[a-zA-Z0-9_-]{1,200}$/.test(gmailMessageId)) return NextResponse.json({ error: "A valid Gmail message ID is required for duplicate protection." }, { status: 400 });
    if (threadId && !/^[a-zA-Z0-9_-]{1,200}$/.test(threadId)) return NextResponse.json({ error: "Invalid Gmail thread ID." }, { status: 400 });
    if (!validEmail(recipientEmail) || !subject || subject.length > 250 || /[\r\n]/.test(subject)) return NextResponse.json({ error: "Check the recipient and subject." }, { status: 400 });
    if (!draftBody || draftBody.length > 20000) return NextResponse.json({ error: "Draft text must be between 1 and 20,000 characters." }, { status: 400 });
    const preference = await supabaseRest<Array<{ status: string }>>("workspace_contact_preferences?workspace_id=eq." + encodeURIComponent(workspaceId()) + "&email=eq." + encodeURIComponent(recipientEmail) + "&select=status&limit=1");
    if (preference[0]?.status === "opted_out" || preference[0]?.status === "blocked") return NextResponse.json({ error: "This address is suppressed. Do not queue or send a reply unless the contact’s status is corrected with valid evidence." }, { status: 409 });
    const inserted = await supabaseRest<QueueRow[]>("gmail_reply_queue?on_conflict=workspace_id,gmail_message_id&select=id,gmail_message_id,thread_id,recipient_email,subject,draft_body,status,created_at,expires_at", {
      method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
      body: JSON.stringify({ workspace_id: workspaceId(), gmail_message_id: gmailMessageId, thread_id: threadId || null, recipient_email: recipientEmail, subject, draft_body: draftBody, status: "draft" }),
    });
    if (inserted[0]) return NextResponse.json({ queued: true, duplicate: false, draft: inserted[0] }, { status: 201 });
    const existing = await supabaseRest<QueueRow[]>("gmail_reply_queue?workspace_id=eq." + encodeURIComponent(workspaceId()) + "&gmail_message_id=eq." + encodeURIComponent(gmailMessageId) + "&select=id,gmail_message_id,thread_id,recipient_email,subject,draft_body,status,created_at,expires_at&limit=1");
    return NextResponse.json({ queued: true, duplicate: true, draft: existing[0] || null });
  } catch {
    return NextResponse.json({ error: "Could not queue this draft. Confirm migration 0005 is applied." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  const denied = guardCommunicationsRequest(request, true);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Connect Supabase and apply migration 0005 to update the reply queue." }, { status: 503 });
  try {
    const body = await request.json() as { id?: unknown; status?: unknown };
    const id = typeof body.id === "string" ? body.id : "";
    const status = body.status;
    if (!/^[0-9a-f-]{36}$/i.test(id) || (status !== "reviewed" && status !== "dismissed")) return NextResponse.json({ error: "Only a valid draft can be marked reviewed or dismissed." }, { status: 400 });
    const rows = await supabaseRest<QueueRow[]>("gmail_reply_queue?id=eq." + encodeURIComponent(id) + "&workspace_id=eq." + encodeURIComponent(workspaceId()) + "&select=id,gmail_message_id,thread_id,recipient_email,subject,draft_body,status,created_at,expires_at", {
      method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ status }),
    });
    if (!rows[0]) return NextResponse.json({ error: "Draft not found in this workspace." }, { status: 404 });
    return NextResponse.json({ updated: true, draft: rows[0] });
  } catch {
    return NextResponse.json({ error: "Could not update the reply queue." }, { status: 503 });
  }
}
