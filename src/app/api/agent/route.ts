import { NextResponse } from "next/server";
import { generateAIText } from "@/lib/ai-provider";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const lead = body?.lead;
    if (!lead || typeof lead.company !== "string" || !lead.company.trim()) {
      return NextResponse.json({ error: "Add a company name first." }, { status: 400 });
    }

    const prompt = [
      "/no_think",
      "You are a careful B2B sales writing assistant.",
      "You are writing on behalf of ONON AI, the seller of the product described below. The recipient is a potential customer at the company described below.",
      "Write one concise, respectful one-to-one business introduction for an early-stage website-design service. Ask whether the recipient would be open to seeing a no-obligation fictional sample concept for their type of business. Do not claim they need a new website or imply a free custom build is included.",
      "Use only the supplied facts. Do not invent research, results, customer names, statistics, or claims.",
      "Never write as if the sender is a buyer asking the recipient about their product. Never ask the recipient to explain ONON AI.",
      "Do not claim to have visited their website, researched them, or observed a problem unless the supplied notes explicitly say so.",
      "Do not assume the recipient needs this product or say their team should improve. Ask for feedback without making claims about their situation.",
      "Do not pretend the sender has met the recipient. Do not use pressure or false urgency.",
      "Describe only the proposed service and scope supplied below. Treat it as an early-stage concept, not an established agency or proven service. Do not claim a finished client project, portfolio results, guaranteed outcomes, or work already completed for the recipient. Do not invent observations about the recipient's website. Ask permission to share the clearly labelled fictional sample and make it easy to decline. The purpose is feedback and validation, not a hard sell. Do not say the service is a great fit, tailored to them, easy to integrate, or likely to improve results. Do not imply you know their needs. Keep it under 100 words. Use a neutral opening, identify the sender as a student exploring a small website-design concept, say the sample is fictional, and ask whether they would be open to giving brief feedback. No invented sender job title, company contact details, recipient name, or previous relationship. Do not include bracketed placeholders. Start with Hello, and sign off with Thank you. only.",
      "Return only the email subject and body. Do not send anything. Include a short disclosure that this is an early-stage concept if relevant.",
      "",
      "Our product: " + String(body.product || "ONON AI Sales Assistant"),
      "Our offer: " + String(body.offer || "AI-assisted business workflows"),
      "Company: " + String(lead.company),
      "Contact: " + String(lead.contact || "Not provided"),
      "Industry: " + String(lead.industry || "Not provided"),
      "Website: " + String(lead.website || "Not provided"),
      "Business notes: " + String(lead.notes || "No additional context supplied"),
    ].join("\n");

    const draft = await generateAIText({ prompt, temperature: 0.45, maxTokens: 500, timeoutMs: 60000 });
    if (!draft) return NextResponse.json({ error: "The configured AI provider returned an empty draft. Please try again." }, { status: 502 });
    return NextResponse.json({ draft });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown local AI error";
    return NextResponse.json({ error: message.includes("fetch failed") || message.includes("ECONNREFUSED") || message.includes("aborted") ? "The configured AI provider is unavailable or timed out. Check its settings and try again." : "The AI request failed: " + message }, { status: 500 });
  }
}
