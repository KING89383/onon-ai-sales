import { NextResponse } from "next/server";
import { deleteGmailTokens } from "@/lib/gmail-auth";
export async function POST() {
  try { await deleteGmailTokens(); return NextResponse.json({ disconnected: true }); }
  catch { return NextResponse.json({ error: "Could not remove the local Gmail connection." }, { status: 500 }); }
}
