// The model call for estimate-meal, through OpenRouter's chat completions API. Runtime-agnostic
// (plain fetch), so index.ts (Deno) and local comparison scripts share the exact same request.
import { OUTPUT_SCHEMA, SYSTEM_PROMPT } from './estimate.ts';

/** The model that estimates meals. Changing it is a reviewed code change, not configuration. */
export const MODEL = 'anthropic/claude-haiku-5.5';

const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const TIMEOUT_MS = 20_000;

export interface OpenRouterOptions {
  apiKey: string;
  model?: string;
  fetch?: typeof fetch;
}

/** Asks the model for the items of `description`. Throws on any failure; the caller maps it to a generic error. */
export async function callOpenRouter(
  description: string,
  { apiKey, model = MODEL, fetch: doFetch = fetch }: OpenRouterOptions,
): Promise<unknown> {
  const res = await doFetch(ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: description },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'meal_estimate', strict: true, schema: OUTPUT_SCHEMA },
      },
      // Meal descriptions are health data. Only route to providers that enforce the schema
      // (require_parameters), don't store prompts non-transiently or train on them
      // (data_collection: 'deny'), and have zero data retention (zdr).
      provider: { require_parameters: true, data_collection: 'deny', zdr: true },
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter responded ${res.status}`);

  const body = (await res.json()) as {
    choices?: { finish_reason?: string; message?: { content?: unknown } }[];
  };
  const choice = body.choices?.[0];
  if (choice?.finish_reason !== 'stop') throw new Error('The model did not finish');
  if (typeof choice.message?.content !== 'string') throw new Error('No content in the response');
  return JSON.parse(choice.message.content);
}
