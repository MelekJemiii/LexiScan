import { z } from 'zod';

/**
 * AI through any OpenAI-compatible API. Groq by default (it has a free tier); set AI_BASE_URL for
 * another one, for example Ollama on your own machine: http://localhost:11434/v1
 */
const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS) || 55_000; // raise it for a slow local model

export const hasAi = () => Boolean(process.env.AI_API_KEY || process.env.AI_BASE_URL);

/** The model's answer, checked against the schema, or null when AI is off or fails. */
export async function askJson<T>(schema: z.ZodType<T>, system: string, user: string, maxTokens = 2000): Promise<T | null> {
  if (!hasAi()) return null;
  const base = (process.env.AI_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');
  const model = process.env.AI_MODEL || 'openai/gpt-oss-20b';
  const { $schema: _, ...jsonSchema } = z.toJSONSchema(schema) as Record<string, unknown>;

  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.AI_API_KEY ?? 'none'}` },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_completion_tokens: maxTokens,
        ...(model.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}),
        response_format: { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: jsonSchema } },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`AI service answered ${res.status}`);
    const data = await res.json();
    return schema.parse(JSON.parse(data.choices[0].message.content));
  } catch (error) {
    console.error('AI request failed:', error instanceof Error ? error.message : error);
    return null;
  }
}
