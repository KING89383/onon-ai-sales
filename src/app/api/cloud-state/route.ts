import { NextResponse } from "next/server";
import { isSupabaseConfigured, supabaseRest, workspaceId } from "@/lib/supabase-rest";

type WorkspaceState = {
  leads?: unknown[];
  inboxMessages?: unknown[];
  campaignQueue?: unknown[];
  studioProjects?: unknown[];
  latestWebsiteDraft?: unknown;
};

type StateRow = { payload: WorkspaceState; updated_at: string };

export async function GET() {
  if (!isSupabaseConfigured()) return NextResponse.json({ configured: false, state: null });
  try {
    const id = encodeURIComponent(workspaceId());
    const rows = await supabaseRest<StateRow[]>("workspace_state?workspace_id=eq." + id + "&select=payload,updated_at&limit=1");
    return NextResponse.json({ configured: true, state: rows[0]?.payload || null, updatedAt: rows[0]?.updated_at || null });
  } catch {
    return NextResponse.json({ error: "Could not load cloud workspace data." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Cloud database is not configured." }, { status: 503 });
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > 2_000_000) return NextResponse.json({ error: "Workspace backup is too large." }, { status: 413 });

  try {
    const body = await request.json() as WorkspaceState;
    const allowed = ["leads", "inboxMessages", "campaignQueue", "studioProjects", "latestWebsiteDraft"] as const;
    const keys = allowed.filter((key) => Object.prototype.hasOwnProperty.call(body || {}, key));
    if (!body || typeof body !== "object" || keys.length === 0) return NextResponse.json({ error: "Invalid workspace backup format." }, { status: 400 });

    const arrayLimits: Record<string, number> = { leads: 10000, inboxMessages: 50000, campaignQueue: 10000, studioProjects: 500 };
    for (const [key, limit] of Object.entries(arrayLimits)) {
      if (key in body && (!Array.isArray(body[key as keyof WorkspaceState]) || (body[key as keyof WorkspaceState] as unknown[]).length > limit)) {
        return NextResponse.json({ error: "Invalid or oversized " + key + " backup." }, { status: 413 });
      }
    }
    if ("latestWebsiteDraft" in body && body.latestWebsiteDraft !== null && (typeof body.latestWebsiteDraft !== "object" || Array.isArray(body.latestWebsiteDraft))) {
      return NextResponse.json({ error: "Invalid latest website draft." }, { status: 400 });
    }

    const payload: WorkspaceState = {};
    for (const key of keys) {
      if (key === "latestWebsiteDraft") payload.latestWebsiteDraft = body.latestWebsiteDraft;
      else if (key === "leads") payload.leads = body.leads;
      else if (key === "inboxMessages") payload.inboxMessages = body.inboxMessages;
      else if (key === "campaignQueue") payload.campaignQueue = body.campaignQueue;
      else if (key === "studioProjects") payload.studioProjects = body.studioProjects;
    }
    await supabaseRest("rpc/merge_workspace_state", {
      method: "POST",
      body: JSON.stringify({ p_workspace_id: workspaceId(), p_payload: payload }),
    });
    return NextResponse.json({ saved: true, updatedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: "Could not save the cloud workspace backup." }, { status: 503 });
  }
}
