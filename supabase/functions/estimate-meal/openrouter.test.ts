// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { OUTPUT_SCHEMA, SYSTEM_PROMPT } from './estimate.ts';
import { MODEL, callOpenRouter } from './openrouter.ts';

const items = {
  items: [{ name: 'Rice', grams: 150, carbs_g: 40, protein_g: 4, fat_g: 0.5, kcal: 180 }],
};

function reply(body: unknown, status = 200) {
  return vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));
}
const completion = (content: unknown, finish_reason = 'stop') => ({
  choices: [{ finish_reason, message: { content } }],
});

describe('callOpenRouter', () => {
  it('sends the prompt, strict schema and privacy routing, and parses the content', async () => {
    const fetch = reply(completion(JSON.stringify(items)));
    await expect(callOpenRouter('Rice', { apiKey: 'sk-or-test', fetch })).resolves.toEqual(items);

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(new Headers(init!.headers).get('Authorization')).toBe('Bearer sk-or-test');
    expect(JSON.parse(init!.body as string)).toMatchObject({
      model: MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: 'Rice' },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'meal_estimate', strict: true, schema: OUTPUT_SCHEMA },
      },
      provider: { require_parameters: true, data_collection: 'deny', zdr: true },
    });
  });

  it('uses the given model', async () => {
    const fetch = reply(completion(JSON.stringify(items)));
    await callOpenRouter('Rice', { apiKey: 'k', model: 'qwen/qwen3.8-flash', fetch });
    expect(JSON.parse(fetch.mock.calls[0]![1]!.body as string).model).toBe('qwen/qwen3.8-flash');
  });

  it.each([
    ['an HTTP error', reply({ error: { message: 'nope' } }, 402)],
    ['a truncated answer', reply(completion('{"items": [', 'length'))],
    ['missing content', reply(completion(null))],
    ['no choices', reply({ choices: [] })],
    ['content that is not JSON', reply(completion('not json'))],
  ])('throws on %s', async (_name, fetch) => {
    await expect(callOpenRouter('Rice', { apiKey: 'k', fetch })).rejects.toThrow();
  });
});
