import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { isSupabaseConfigured, supabaseRest, workspaceId } from "@/lib/supabase-rest";

export type GmailTokenSet = { access_token?: string; refresh_token?: string; expiry_date?: number; token_type?: string; scope?: string };
const tokenPath = path.join(process.cwd(), ".data", "gmail-token.enc");

function key() {
  const value = process.env.ONON_TOKEN_ENCRYPTION_KEY;
  if (!value || !/^[a-f0-9]{64}$/i.test(value)) throw new Error("Missing ONON_TOKEN_ENCRYPTION_KEY.");
  return Buffer.from(value, "hex");
}

function encryptTokens(tokens: GmailTokenSet) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(tokens), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
}

function decryptTokens(value: string): GmailTokenSet {
  const data = Buffer.from(value, "base64");
  if (data.length < 29) throw new Error("Stored Gmail token data is invalid.");
  const decipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8")) as GmailTokenSet;
}

export async function saveGmailTokens(tokens: GmailTokenSet) {
  if (process.env.NODE_ENV === "production" && !isSupabaseConfigured()) throw new Error("Cloud Gmail token storage is not configured.");
  if (isSupabaseConfigured()) {
    await supabaseRest("gmail_token_store?on_conflict=workspace_id", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ workspace_id: workspaceId(), encrypted_tokens: encryptTokens(tokens), updated_at: new Date().toISOString() }) });
    return;
  }
  const encrypted = encryptTokens(tokens);
  await mkdir(path.dirname(tokenPath), { recursive: true, mode: 0o700 });
  await writeFile(tokenPath, encrypted, { mode: 0o600 });
}

export async function readGmailTokens(): Promise<GmailTokenSet | null> {
  if (process.env.NODE_ENV === "production" && !isSupabaseConfigured()) throw new Error("Cloud Gmail token storage is not configured.");
  if (isSupabaseConfigured()) {
    const id = encodeURIComponent(workspaceId());
    const rows = await supabaseRest<Array<{ encrypted_tokens: string }>>(`gmail_token_store?workspace_id=eq.${id}&select=encrypted_tokens&limit=1`);
    return rows[0] ? decryptTokens(rows[0].encrypted_tokens) : null;
  }
  try { return decryptTokens(await readFile(tokenPath, "utf8")); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === "ENOENT") return null; throw error; }
}

export async function deleteGmailTokens() {
  if (process.env.NODE_ENV === "production" && !isSupabaseConfigured()) throw new Error("Cloud Gmail token storage is not configured.");
  if (isSupabaseConfigured()) {
    const id = encodeURIComponent(workspaceId());
    await supabaseRest(`gmail_token_store?workspace_id=eq.${id}`, { method: "DELETE" });
    return;
  }
  try { await unlink(tokenPath); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error; }
}

export async function gmailAccessToken() {
  const tokens = await readGmailTokens();
  if (!tokens?.refresh_token) return null;
  if (tokens.access_token && tokens.expiry_date && tokens.expiry_date > Date.now() + 60_000) return tokens.access_token;
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) throw new Error("Google OAuth is not configured.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, client_secret: GOOGLE_CLIENT_SECRET, refresh_token: tokens.refresh_token, grant_type: "refresh_token" }),
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) throw new Error("Gmail token refresh failed.");
  const next = { ...tokens, access_token: result.access_token, expiry_date: Date.now() + Number(result.expires_in || 3600) * 1000 };
  await saveGmailTokens(next);
  return next.access_token as string;
}
