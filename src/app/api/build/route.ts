import { NextResponse } from "next/server";
import { generateAIText } from "@/lib/ai-provider";

type Brief = {
  businessName?: string;
  businessType?: string;
  description?: string;
  audience?: string;
  location?: string;
  services?: string;
  contact?: string;
  style?: string;
  goal?: string;
  language?: string;
};

function clean(value: unknown, max = 1200) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function parseModelJson(raw: string) {
  const cleaned = raw.trim().replace(/^\x60{3}(?:json)?\s*/i, "").replace(/\s*\x60{3}$/i, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The AI did not return valid website content. Please try again.");
  return JSON.parse(cleaned.slice(start, end + 1));
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Brief;
    const brief = {
      businessName: clean(body.businessName, 100),
      businessType: clean(body.businessType, 120),
      description: clean(body.description, 1000),
      audience: clean(body.audience, 300),
      location: clean(body.location, 160),
      services: clean(body.services, 700),
      contact: clean(body.contact, 240),
      style: clean(body.style, 100),
      goal: clean(body.goal, 180),
      language: clean(body.language, 40) || "English",
    };

    if (!brief.businessName || !brief.businessType || !brief.description) {
      return NextResponse.json({ error: "Add the business name, business type and a short description first." }, { status: 400 });
    }

    const prompt = [
      "/no_think",
      "You are a careful professional website copywriter. Create a first-draft one-page website content plan from the supplied customer brief.",
      "Return ONLY valid JSON with these exact keys: tagline, headline, introduction, aboutHeading, aboutText, services, callToAction, contactLine, metaTitle, metaDescription.",
      "services must be an array of exactly 3 objects, each with title and description string fields.",
      "Use only facts in the brief. Never invent awards, years in business, testimonials, customer counts, certifications, prices, opening hours, addresses, contact details, guarantees or claims.",
      "If a detail is missing, omit it or use neutral wording. contactLine must be empty if no contact detail is supplied.",
      "Do not invent extra services. Use only the services explicitly listed; if fewer than three are provided, create broader descriptions based only on the business description and do not imply unconfirmed offerings.",
      "Write ALL customer-facing website copy in " + brief.language + ". Keep the business name, supplied brand names, addresses, email addresses and phone numbers unchanged. Use natural local phrasing, correct grammar and culturally appropriate spelling. Avoid clichés, exaggerated claims and fake urgency. The result is a draft for customer review, not a published or verified website.",
      "Do not include markdown fences or any text outside the JSON object.",
      "",
      "BUSINESS BRIEF:",
      JSON.stringify(brief, null, 2),
    ].join("\n");

    const raw = await generateAIText({ prompt, temperature: 0.35, maxTokens: 900, timeoutMs: 90000, format: "json" });
    const parsed = parseModelJson(raw);
    const services = Array.isArray(parsed.services) ? parsed.services.slice(0, 3).map((item: unknown) => ({
      title: clean((item as { title?: unknown })?.title, 90),
      description: clean((item as { description?: unknown })?.description, 240),
    })) : [];

    const content = {
      tagline: clean(parsed.tagline, 100),
      headline: clean(parsed.headline, 130),
      introduction: clean(parsed.introduction, 350),
      aboutHeading: clean(parsed.aboutHeading, 100),
      aboutText: clean(parsed.aboutText, 500),
      services,
      callToAction: clean(parsed.callToAction, 70),
      contactLine: brief.contact,
      metaTitle: clean(parsed.metaTitle, 70),
      metaDescription: clean(parsed.metaDescription, 160),
      businessName: brief.businessName,
      businessType: brief.businessType,
      location: brief.location,
      style: brief.style || "Modern",
      createdAt: new Date().toISOString(),
      status: "Draft · not published",
      language: brief.language,
    };

    if (!content.headline || !content.introduction || services.length === 0 || services.some((item: { title: string; description: string }) => !item.title || !item.description)) {
      return NextResponse.json({ error: "The AI returned incomplete website content. Try a more detailed brief." }, { status: 502 });
    }

    return NextResponse.json({ content });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown local AI error";
    const unavailable = message.includes("fetch failed") || message.includes("ECONNREFUSED") || message.includes("Connect Timeout") || message.includes("aborted");
    return NextResponse.json({ error: unavailable ? "The configured AI provider is unavailable or timed out. Check its settings and try again." : message }, { status: 500 });
  }
}
