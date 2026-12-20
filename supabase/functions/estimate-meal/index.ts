import Anthropic from '@anthropic-ai/sdk';
import { handle, OUTPUT_SCHEMA, SYSTEM_PROMPT } from './estimate.ts';

async function callModel(description: string): Promise<unknown> {
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');

  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 20_000 });
  const message = await client.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 2048,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: description }],
    output_config: { format: { type: 'json_schema', schema: OUTPUT_SCHEMA } },
  });

  if (message.stop_reason !== 'end_turn') {
    throw new Error(`Unexpected stop_reason: ${message.stop_reason}`);
  }
  const block = message.content.find((b) => b.type === 'text');
  if (!block || block.type !== 'text') throw new Error('No text block in the response');
  return JSON.parse(block.text);
}

Deno.serve((req) => handle(req, { callModel }));
