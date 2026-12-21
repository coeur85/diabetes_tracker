// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import * as limits from '../../../src/lib/limits.ts';
import { handle, LIMITS, OUTPUT_SCHEMA } from './estimate.ts';

const item = { name: 'Rice', grams: 150.04, carbs_g: 40.04, protein_g: 4, fat_g: 0.5, kcal: 180.6 };

/** An unsigned JWT with these claims (the platform verifies signatures before the handler runs). */
function jwt(claims: object) {
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${part({ alg: 'ES256', typ: 'JWT' })}.${part(claims)}.signature`;
}
const USER_TOKEN = jwt({ sub: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', role: 'authenticated' });

function post(body: unknown, token: string | null = USER_TOKEN) {
  return new Request('http://localhost/estimate-meal', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token === null ? {} : { Authorization: `Bearer ${token}` }),
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}
const ok = (out: unknown) => ({ callModel: vi.fn().mockResolvedValue(out) });

describe('estimate-meal handle', () => {
  it('answers OPTIONS with CORS headers', async () => {
    const res = await handle(new Request('http://localhost/', { method: 'OPTIONS' }), ok({}));
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(res.headers.get('Access-Control-Allow-Headers')).toBe(
      'authorization, x-client-info, apikey, content-type',
    );
    expect(res.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS');
  });

  it('rejects non-POST with 405 and CORS headers', async () => {
    const res = await handle(new Request('http://localhost/', { method: 'GET' }), ok({}));
    expect(res.status).toBe(405);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  });

  it.each([
    ['no Authorization header', null],
    ['the anon JWT', jwt({ role: 'anon' })],
    ['a publishable key', 'sb_publishable_abc'],
    ['a user token without a subject', jwt({ role: 'authenticated' })],
    ['a malformed token', 'a.%%%.c'],
  ])('returns 401 without calling the model for %s', async (_name, token) => {
    const deps = ok({ items: [item] });
    const res = await handle(post({ description: 'rice' }, token), deps);
    expect(res.status).toBe(401);
    expect(deps.callModel).not.toHaveBeenCalled();
  });

  it.each([
    ['missing description', {}],
    ['blank description', { description: '   ' }],
    ['non-string description', { description: 5 }],
    ['501 chars', { description: 'a'.repeat(501) }],
    ['invalid JSON', '{nope'],
  ])('returns 400 for %s', async (_name, body) => {
    const deps = ok({ items: [item] });
    const res = await handle(post(body), deps);
    expect(res.status).toBe(400);
    expect(deps.callModel).not.toHaveBeenCalled();
  });

  it('accepts a 500 char description', async () => {
    const res = await handle(post({ description: 'a'.repeat(500) }), ok({ items: [item] }));
    expect(res.status).toBe(200);
  });

  it('returns items and server-side summed, rounded totals', async () => {
    const deps = ok({
      items: [
        item,
        { name: 'Chicken', grams: 100, carbs_g: 0, protein_g: 30.06, fat_g: 5, kcal: 165.2 },
      ],
      totals: { carbs_g: 9999, protein_g: 9999, fat_g: 9999, kcal: 9999 },
    });
    const res = await handle(post({ description: ' rice\nchicken ' }), deps);
    expect(res.status).toBe(200);
    expect(deps.callModel).toHaveBeenCalledWith('rice\nchicken');
    expect(await res.json()).toEqual({
      items: [
        { name: 'Rice', grams: 150, carbs_g: 40, protein_g: 4, fat_g: 0.5, kcal: 181 },
        { name: 'Chicken', grams: 100, carbs_g: 0, protein_g: 30.1, fat_g: 5, kcal: 165 },
      ],
      totals: { carbs_g: 40, protein_g: 34.1, fat_g: 5.5, kcal: 346 },
    });
  });

  it.each([
    ['not an object', 'hello'],
    ['missing items', {}],
    ['empty items', { items: [] }],
    ['wrong field type', { items: [{ ...item, kcal: 'lots' }] }],
  ])('returns 502 for malformed model output (%s)', async (_name, out) => {
    const res = await handle(post({ description: 'rice' }), ok(out));
    expect(res.status).toBe(502);
  });

  it('returns 422 when a total is over the limits', async () => {
    const big = { name: 'Feast', grams: 900, carbs_g: 600, protein_g: 10, fat_g: 10, kcal: 6000 };
    const res = await handle(post({ description: 'feast' }), ok({ items: [big, big] }));
    expect(res.status).toBe(422);
  });

  it('accepts a heavy portion whose nutrition is within the limits', async () => {
    const water = { name: 'Water', grams: 1500, carbs_g: 0, protein_g: 0, fat_g: 0, kcal: 0 };
    const res = await handle(post({ description: '1.5 L water' }), ok({ items: [water] }));
    expect(res.status).toBe(200);
  });

  it('returns 422 when a portion weighs over 5000 g', async () => {
    const vat = { name: 'Soup', grams: 5001, carbs_g: 10, protein_g: 5, fat_g: 2, kcal: 80 };
    const res = await handle(post({ description: 'soup' }), ok({ items: [vat] }));
    expect(res.status).toBe(422);
  });

  it('returns 422 when an item has a negative value', async () => {
    const bread = { name: 'Bread', grams: 50, carbs_g: 25, protein_g: 4, fat_g: 1, kcal: 130 };
    const odd = { name: 'Odd', grams: 10, carbs_g: -5, protein_g: 0, fat_g: 0, kcal: 0 };
    const res = await handle(post({ description: 'bread' }), ok({ items: [bread, odd] }));
    expect(res.status).toBe(422);
  });

  it('returns 502 when the model call throws, without echoing the description', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const secret = 'secret-meal-xyz';
    const deps = { callModel: vi.fn().mockRejectedValue(new Error(`boom ${secret}`)) };
    const res = await handle(post({ description: secret }), deps);
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain(secret);
    expect(JSON.stringify(spy.mock.calls)).not.toContain(secret);
    spy.mockRestore();
  });
});

describe('output schema', () => {
  it('has no unsupported bounds and closes every object', () => {
    expect(JSON.stringify(OUTPUT_SCHEMA)).not.toMatch(/minimum|maximum|minLength|maxLength/);
    expect(OUTPUT_SCHEMA.additionalProperties).toBe(false);
    expect(OUTPUT_SCHEMA.properties.items.items.additionalProperties).toBe(false);
  });
});

describe('duplicated limits', () => {
  it('match src/lib/limits.ts', () => {
    expect(LIMITS.DESCRIPTION_MIN).toBe(limits.MEAL_DESCRIPTION_MIN);
    expect(LIMITS.DESCRIPTION_MAX).toBe(limits.MEAL_DESCRIPTION_MAX);
    expect(LIMITS.GRAMS_MIN).toBe(limits.NUTRITION_GRAMS_MIN);
    expect(LIMITS.GRAMS_MAX).toBe(limits.NUTRITION_GRAMS_MAX);
    expect(LIMITS.KCAL_MIN).toBe(limits.KCAL_MIN);
    expect(LIMITS.KCAL_MAX).toBe(limits.KCAL_MAX);
  });
});
