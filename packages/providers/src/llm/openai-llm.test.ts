import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';
import { OpenAiLlmProvider } from './openai-llm.js';

const SCHEMA = z.object({ title: z.string(), count: z.number().int() });

interface Reply {
  content?: string;
  finishReason?: string;
  status?: number;
}

function stubOpenAi(replies: Reply[]): { fetchImpl: typeof fetch; bodies: string[] } {
  const bodies: string[] = [];

  const fetchImpl = (async (_input: unknown, init?: RequestInit) => {
    bodies.push(String(init?.body ?? ''));
    const reply = replies[Math.min(bodies.length - 1, replies.length - 1)]!;

    if (reply.status && reply.status !== 200) {
      return new Response('nope', { status: reply.status });
    }

    return new Response(
      JSON.stringify({
        choices: [
          {
            message: { role: 'assistant', content: reply.content ?? '' },
            finish_reason: reply.finishReason ?? 'stop',
          },
        ],
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as unknown as typeof fetch;

  return { fetchImpl, bodies };
}

test('returns a validated object on the first try', async () => {
  const { fetchImpl, bodies } = stubOpenAi([{ content: '{"title":"A","count":2}' }]);
  const provider = new OpenAiLlmProvider({ apiKey: 'k', fetchImpl });

  assert.deepEqual(await provider.completeJson({ system: 's', user: 'u', schema: SCHEMA }), {
    title: 'A',
    count: 2,
  });
  assert.equal(bodies.length, 1);
});

test('strips a markdown code fence', async () => {
  const { fetchImpl } = stubOpenAi([
    { content: '```json\n{"title":"A","count":2}\n```' },
  ]);
  const provider = new OpenAiLlmProvider({ apiKey: 'k', fetchImpl });

  assert.equal(
    (await provider.completeJson({ system: 's', user: 'u', schema: SCHEMA })).title,
    'A',
  );
});

test('retries malformed JSON instead of giving up on it', async () => {
  // The previous implementation threw on the first parse failure, so the most
  // likely failure on a large plan got no retry at all.
  const { fetchImpl, bodies } = stubOpenAi([
    { content: '{"title":"A", "count":' },
    { content: '{"title":"A","count":2}' },
  ]);
  const warnings: string[] = [];

  const provider = new OpenAiLlmProvider({
    apiKey: 'k',
    fetchImpl,
    onWarn: (message) => warnings.push(message),
  });

  assert.equal(
    (await provider.completeJson({ system: 's', user: 'u', schema: SCHEMA })).count,
    2,
  );
  assert.equal(bodies.length, 2, 'it retried');
  assert.match(bodies[1]!, /was not valid JSON/);
  assert.equal(warnings.length, 1);
});

test('feeds schema errors back and succeeds on the retry', async () => {
  const { fetchImpl, bodies } = stubOpenAi([
    { content: '{"title":"A","count":"two"}' },
    { content: '{"title":"A","count":2}' },
  ]);
  const provider = new OpenAiLlmProvider({ apiKey: 'k', fetchImpl });

  await provider.completeJson({ system: 's', user: 'u', schema: SCHEMA });
  assert.match(bodies[1]!, /rejected by the schema validator/);
  assert.match(bodies[1]!, /count/);
});

test('reports a truncated completion as an output-limit problem', async () => {
  // Reported as invalid JSON before, which sends you looking in the wrong place.
  const { fetchImpl, bodies } = stubOpenAi([
    { content: '{"title":"A","count":', finishReason: 'length' },
  ]);
  const provider = new OpenAiLlmProvider({ apiKey: 'k', fetchImpl });

  await assert.rejects(
    () => provider.completeJson({ system: 's', user: 'u', schema: SCHEMA }),
    /truncated the response at the output-token limit/,
  );
  assert.equal(bodies.length, 1, 'retrying a truncation would just truncate again');
});

test('gives up after the attempt budget', async () => {
  const { fetchImpl, bodies } = stubOpenAi([{ content: '{"title":"A"}' }]);
  const provider = new OpenAiLlmProvider({ apiKey: 'k', fetchImpl, maxAttempts: 3 });

  await assert.rejects(
    () => provider.completeJson({ system: 's', user: 'u', schema: SCHEMA }),
    /did not return a valid plan after 3 attempts/,
  );
  assert.equal(bodies.length, 3);
});

test('a rejected key fails loudly rather than retrying', async () => {
  const { fetchImpl, bodies } = stubOpenAi([{ status: 401 }]);
  const provider = new OpenAiLlmProvider({ apiKey: 'bad', fetchImpl });

  await assert.rejects(
    () => provider.completeJson({ system: 's', user: 'u', schema: SCHEMA }),
    /rejected the API key \(401\)\. Check OPENAI_API_KEY/,
  );
  assert.equal(bodies.length, 1);
});

test('a long list of schema errors is trimmed before it is sent back', async () => {
  const wide = z.object(
    Object.fromEntries(
      Array.from({ length: 30 }, (_, index) => [`field${index}`, z.string()]),
    ) as Record<string, z.ZodString>,
  );

  const { fetchImpl, bodies } = stubOpenAi([{ content: '{}' }, { content: '{}' }]);
  const provider = new OpenAiLlmProvider({ apiKey: 'k', fetchImpl, maxAttempts: 2 });

  await assert.rejects(() => provider.completeJson({ system: 's', user: 'u', schema: wide }));
  assert.match(bodies[1]!, /and 22 more/);
});
