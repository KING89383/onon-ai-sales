import { NextResponse } from "next/server";
import { generateAIText } from "@/lib/ai-provider";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const lead = body?.lead;
    if (!lead || typeof lead.company !== "string" || !lead.company.trim()) {
      return NextResponse.json({ error: "Select a prospect first." }, { status: 400 });
    }
    const prompt = [
      "/no_think",
      "You are a research-planning assistant. The user has supplied a short public business-directory record.",
      "Do not assess buying intent, product fit, needs, business size, revenue, or industry-wide patterns.",
      "Do not state any facts about the company. Do not summarize the input. Do not recommend contacting anyone.",
      "Return exactly three short, neutral questions that a human could answer by checking the company's public website or public business pages.",
      "The questions should help the human verify the company's public services, customer-facing workflows, and whether a sales pipeline tool is relevant. Phrase them as questions, not assumptions.",
      "Do not ask for private information or personal contact details. Do not recommend sending messages.",
      "Return only a numbered list of three questions.",
      "",
      "Business name: " + String(lead.company),
      "Directory category: " + String(lead.industry || "Not listed"),
      "Public website listed: " + String(lead.website || "Not listed"),
    ].join("\n");
    const analysis = await generateAIText({ prompt, temperature: 0.2, maxTokens: 350, timeoutMs: 60000 });
    if (!analysis) return NextResponse.json({ error: "The configured AI provider returned an empty assessment." }, { status: 502 });
    return NextResponse.json({ analysis });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown local AI error";
    return NextResponse.json({ error: message.includes("fetch failed") || message.includes("ECONNREFUSED") || message.includes("aborted") ? "The configured AI provider is unavailable or timed out. Check its settings and try again." : "The AI assessment failed: " + message }, { status: 500 });
  }
}
