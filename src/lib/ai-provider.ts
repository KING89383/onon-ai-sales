export type AIFormat = "text" | "json";

type GenerateOptions = {
  prompt: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  format?: AIFormat;
};

function configuredProvider() {
  return (process.env.AI_PROVIDER || (process.env.NODE_ENV === "production" ? "openai-compatible" : "ollama")).trim().toLowerCase();
}

/**
 * Provider-neutral AI entry point.
 * Local development defaults to Ollama; cloud deployments can use any
 * OpenAI-compatible chat-completions endpoint without changing route code.
 */
export async function generateAIText(options: GenerateOptions): Promise<string> {
  const provider = configuredProvider();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 60_000);

  try {
    if (provider === "ollama") {
      const baseUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/+$/, "");
      const model = process.env.OLLAMA_MODEL || "qwen3:1.7b";
      const response = await fetch(`${baseUrl}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          prompt: options.prompt,
          think: false,
          stream: false,
          ...(options.format === "json" ? { format: "json" } : {}),
          options: {
            temperature: options.temperature ?? 0.35,
            num_predict: options.maxTokens ?? 500,
          },
        }),
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`AI provider returned HTTP ${response.status}.`);
      const result = await response.json() as { response?: unknown };
      if (typeof result.response !== "string" || !result.response.trim()) {
        throw new Error("The AI provider returned an empty response.");
      }
      return result.response.trim();
    }

    if (provider === "openai-compatible") {
      const baseUrl = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
      const apiKey = process.env.AI_API_KEY;
      const model = process.env.AI_MODEL;
      if (!apiKey || !model) throw new Error("Cloud AI is not configured. Set AI_API_KEY and AI_MODEL.");
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: options.prompt }],
          temperature: options.temperature ?? 0.35,
          max_tokens: options.maxTokens ?? 500,
          ...(options.format === "json" ? { response_format: { type: "json_object" } } : {}),
        }),
        signal: controller.signal,
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`Cloud AI provider returned HTTP ${response.status}.`);
      const result = await response.json() as {
        choices?: Array<{ message?: { content?: unknown } }>;
      };
      const content = result.choices?.[0]?.message?.content;
      if (typeof content !== "string" || !content.trim()) {
        throw new Error("The cloud AI provider returned an empty response.");
      }
      return content.trim();
    }

    throw new Error(`Unsupported AI_PROVIDER "${provider}". Use "ollama" or "openai-compatible".`);
  } finally {
    clearTimeout(timeout);
  }
}
