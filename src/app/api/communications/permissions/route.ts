import { NextRequest, NextResponse } from "next/server";
import { guardCommunicationsRequest, normaliseEmail, validEmail } from "@/lib/communications-guard";
import { isSupabaseConfigured, supabaseRest, workspaceId } from "@/lib/supabase-rest";

type PreferenceRow = { email: string; status: "active" | "opted_out" | "blocked"; permission_basis: string; evidence: string | null; source: string | null; captured_at: string | null; updated_at: string };

export async function GET(request: NextRequest) {
  const denied = guardCommunicationsRequest(request);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Connect Supabase and apply migration 0005 to use persistent contact preferences." }, { status: 503 });
  try {
    const email = normaliseEmail(request.nextUrl.searchParams.get("email"));
    const filter = email ? "&email=eq." + encodeURIComponent(email) : "";
    const rows = await supabaseRest<PreferenceRow[]>("workspace_contact_preferences?workspace_id=eq." + encodeURIComponent(workspaceId()) + filter + "&select=email,status,permission_basis,evidence,source,captured_at,updated_at&order=updated_at.desc&limit=200");
    return NextResponse.json({ preferences: rows });
  } catch {
    return NextResponse.json({ error: "Could not load contact preferences. Confirm migration 0005 is applied." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const denied = guardCommunicationsRequest(request, true);
  if (denied) return denied;
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Connect Supabase and apply migration 0005 to save contact preferences." }, { status: 503 });
  try {
    const body = await request.json() as { email?: unknown; status?: unknown; permissionBasis?: unknown; evidence?: unknown; source?: unknown; capturedAt?: unknown };
    const email = normaliseEmail(body.email);
    const status = body.status;
    const permissionBasis = typeof body.permissionBasis === "string" ? body.permissionBasis.trim() : "unknown";
    const evidence = typeof body.evidence === "string" ? body.evidence.trim().slice(0, 2000) : "";
    const source = typeof body.source === "string" ? body.source.trim().slice(0, 500) : "";
    const capturedAt = typeof body.capturedAt === "string" && !Number.isNaN(Date.parse(body.capturedAt)) ? new Date(body.capturedAt).toISOString() : null;
    if (!validEmail(email)) return NextResponse.json({ error: "Enter one valid email address." }, { status: 400 });
    if (status !== "active" && status !== "opted_out" && status !== "blocked") return NextResponse.json({ error: "Choose active, opted_out or blocked." }, { status: 400 });
    const allowedBases = ["inbound_request", "explicit_consent", "existing_customer", "other", "unknown"];
    if (!allowedBases.includes(permissionBasis)) return NextResponse.json({ error: "Invalid permission basis." }, { status: 400 });
    if (status === "active" && permissionBasis !== "unknown" && !evidence) return NextResponse.json({ error: "Add the evidence/source supporting this recorded basis, or leave the basis as unknown." }, { status: 400 });
    const row = { workspace_id: workspaceId(), email, status, permission_basis: permissionBasis, evidence: evidence || null, source: source || null, captured_at: capturedAt, updated_at: new Date().toISOString() };
    const saved = await supabaseRest<PreferenceRow[]>("workspace_contact_preferences?on_conflict=workspace_id,email&select=email,status,permission_basis,evidence,source,captured_at,updated_at", {
      method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=representation" }, body: JSON.stringify(row),
    });
    return NextResponse.json({ saved: true, preference: saved[0] || null });
  } catch {
    return NextResponse.json({ error: "Could not save this preference. Confirm migration 0005 is applied." }, { status: 503 });
  }
}
