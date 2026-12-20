import { handle } from './estimate.ts';
import { callOpenRouter } from './openrouter.ts';

async function callModel(description: string): Promise<unknown> {
  const apiKey = Deno.env.get('OPENROUTER_API_KEY');
  if (!apiKey) throw new Error('OPENROUTER_API_KEY is not set');
  return callOpenRouter(description, { apiKey });
}

Deno.serve((req) => handle(req, { callModel }));
