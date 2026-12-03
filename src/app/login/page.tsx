"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Sign-in failed.");
      const next = new URLSearchParams(window.location.search).get("next") || "/"; router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/");
    } catch (err) { setError(err instanceof Error ? err.message : "Sign-in failed."); } finally { setBusy(false); }
  }
  return <main className="min-h-screen flex items-center justify-center bg-[#080b10] px-5 text-white"><form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111722] p-8 shadow-2xl"><div className="mb-8"><div className="text-xs font-semibold tracking-[.28em] text-cyan-300">ONON AI SALES</div><h1 className="mt-3 text-3xl font-semibold">Welcome back</h1><p className="mt-2 text-sm text-slate-400">Sign in to your private sales workspace.</p></div><label className="mb-2 block text-sm text-slate-300" htmlFor="password">Workspace password</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#080d15] px-4 py-3 outline-none focus:border-cyan-400" />{error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}<button disabled={busy} className="mt-5 w-full rounded-xl bg-cyan-300 px-4 py-3 font-semibold text-slate-950 disabled:opacity-50">{busy ? "Signing in…" : "Sign in"}</button><p className="mt-5 text-xs leading-5 text-slate-500">Private workspace. Keep your password confidential.</p></form></main>;
}
