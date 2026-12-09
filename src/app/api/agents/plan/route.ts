import { NextResponse } from "next/server";
import { generateAIText } from "@/lib/ai-provider";
type PlanTask = { agent: string; title: string; detail: string; approval: "not_required" | "required"; priority: "high" | "medium" | "low" };
function clean(value: unknown, max = 500): string { return typeof value === "string" ? value.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : ""; }
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const goal = clean(body?.goal, 500), business = clean(body?.business, 700), budget = clean(body?.budget, 80) || "€0";
    if (!goal) return NextResponse.json({ error: "Describe the goal first." }, { status: 400 });
    const prompt = [
      "/no_think",
      "You are the ONON AI Agency operations coordinator. Create a practical, low-cost execution plan for a small-business website and growth agency. Be realistic and careful.",
      "Return only valid JSON: {summary:string,tasks:[{agent:string,title:string,detail:string,approval:'not_required'|'required',priority:'high'|'medium'|'low'}],risks:string[],firstStep:string}.",
      "Use 4 to 7 concrete sequential tasks. Agent names must be Coordinator, Research, Website, Quality Assurance or Growth.",
      "Prefer free local tools. Never invent business facts, leads, contact details, consent, customers, revenue or results. No personal-data scraping, unsolicited bulk email, spam or deceptive claims.",
      "Assume routine work, publishing to user-owned connected destinations, and individual customer communications to appropriate recipients can be automated within configured permissions. Mark approval required for payments, purchases, paid subscriptions, or actions outside the configured permissions.",
      "Never generate unsolicited bulk outreach, spam, deceptive messages, or contact people who opted out. Use verified business facts and respect platform rules. This endpoint creates a plan only; never claim actions are complete.",
      "GOAL: " + goal, "BUSINESS CONTEXT: " + (business || "None supplied."), "BUDGET: " + budget
    ].join("\n");
    const raw = await generateAIText({ prompt, temperature: 0.25, maxTokens: 1100, timeoutMs: 90000, format: "json" });
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const allowed = new Set(["Coordinator", "Research", "Website", "Quality Assurance", "Growth"]);
    const tasks: PlanTask[] = Array.isArray(parsed.tasks) ? parsed.tasks.slice(0, 7).flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      const agent = clean(row.agent, 40), title = clean(row.title, 100), detail = clean(row.detail, 280);
      if (!allowed.has(agent) || !title || !detail) return [];
      return [{ agent, title, detail, approval: row.approval === "required" ? "required" : "not_required", priority: row.priority === "high" || row.priority === "low" ? row.priority : "medium" }];
    }) : [];
    const summary = clean(parsed.summary, 500), risks = Array.isArray(parsed.risks) ? parsed.risks.slice(0, 5).map((item) => clean(item, 220)).filter(Boolean) : [], firstStep = clean(parsed.firstStep, 280);
    if (!summary || tasks.length < 3 || !firstStep) return NextResponse.json({ error: "The coordinator returned an incomplete plan. Try a more specific goal." }, { status: 502 });
    return NextResponse.json({ plan: { summary, tasks, risks, firstStep, createdAt: new Date().toISOString(), status: "Plan only · no actions executed" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown coordinator error";
    const unavailable = message.includes("fetch failed") || message.includes("ECONNREFUSED") || message.includes("aborted");
    return NextResponse.json({ error: unavailable ? "The local AI provider is unavailable or timed out. Check that Ollama is running." : "Could not create the plan. Check the AI provider and try again." }, { status: 500 });
  }
}
