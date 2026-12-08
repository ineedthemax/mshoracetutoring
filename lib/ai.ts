// Shared Claude call with retry, model fallback, and forgiving JSON parsing.
import Anthropic from "@anthropic-ai/sdk";

// Tried in order. If a model has been retired (404 / not_found), the next one is used.
export const AI_MODELS = ["claude-haiku-4-5", "claude-haiku-5-5", "claude-sonnet-5-5"] as const;

export class AiError extends Error {}

function describe(e: unknown): string {
  if (e instanceof Anthropic.APIError) return `${e.status ?? ""} ${e.name}: ${e.message}`.trim();
  return e instanceof Error ? e.message : String(e);
}

function isModelMissing(e: unknown): boolean {
  return e instanceof Anthropic.APIError && (e.status === 404 || (e.status === 400 && /not_found|model/i.test(e.message)));
}

/** Pull the first complete JSON object out of text (handles ``` fences and extra prose). */
export function parseJsonObject<T>(text: string): T {
  const cleaned = text.replace(/```(?:json)?/gi, "");
  const start = cleaned.indexOf("{");
  if (start < 0) throw new AiError("AI reply had no JSON object");
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return JSON.parse(cleaned.slice(start, i + 1)) as T;
  }
  throw new AiError("AI reply JSON was cut off");
}

/**
 * Ask Claude for a JSON object. Retries once per model, falls back to newer
 * models if one is retired, and throws AiError with a readable reason.
 */
export async function askJson<T>(prompt: string, maxTokens: number, budgetMs = 40_000): Promise<{ data: T; model: string }> {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiError("ANTHROPIC_API_KEY is not set on the server");
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const errors: string[] = [];
  const deadline = Date.now() + budgetMs;

  for (const model of AI_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (Date.now() > deadline) throw new AiError(`Ran out of time. ${errors.join(" | ")}`);
      try {
        const message = await client.messages.create(
          {
          model,
          max_tokens: maxTokens,
          messages: [{ role: "user", content: prompt }],
          },
          { timeout: Math.max(5_000, deadline - Date.now()), maxRetries: 0 }
        );
        const text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
        if (message.stop_reason === "max_tokens") throw new AiError("AI reply was too long and got cut off");
        return { data: parseJsonObject<T>(text), model };
      } catch (e) {
        errors.push(`${model} try ${attempt}: ${describe(e)}`);
        if (isModelMissing(e)) break; // go to the next model
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
          throw new AiError(`AI key rejected (${describe(e)})`);
        }
      }
    }
  }
  throw new AiError(errors.join(" | "));
}
