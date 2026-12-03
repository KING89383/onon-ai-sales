import "server-only";

const base = () => (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const serviceKey = () => process.env.SUPABASE_SERVICE_ROLE_KEY || "";

export function isSupabaseConfigured() { return Boolean(base() && serviceKey()); }

export async function supabaseRest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!isSupabaseConfigured()) throw new Error("Cloud database is not configured.");
  const response = await fetch(base() + "/rest/v1/" + path.replace(/^\/+/, ""), {
    ...init,
    headers: { apikey: serviceKey(), Authorization: "Bearer " + serviceKey(), "Content-Type": "application/json", ...(init.headers || {}) },
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error("Cloud database request failed (" + response.status + "): " + detail.slice(0, 300));
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function workspaceId() { return process.env.ONON_WORKSPACE_ID || "onon-primary"; }
