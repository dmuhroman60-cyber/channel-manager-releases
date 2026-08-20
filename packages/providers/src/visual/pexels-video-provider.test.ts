import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import type { VisualRequest } from '@avp/core';
import { PexelsVideoProvider, selectVideoFile } from './pexels-video-provider.js';

const SEARCH_FIXTURE = JSON.parse(
  readFileSync(new URL('./__fixtures__/pexels-search.json', import.meta.url), 'utf8'),
);

const REQUEST: VisualRequest = { type: 'stock_video', query: '1950s American farm' };

/** Records the calls so assertions can check the request, not just the result. */
function mockFetch(
  handler: (url: string, init?: RequestInit) => Response | Promise<Response>,
): { fetchImpl: typeof fetch; calls: string[] } {
  const calls: string[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    calls.push(url);
    return handler(url, init);
  }) as unknown as typeof fetch;
  return { fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('selects the most relevant suitable clip and its best rendition', async (t) => {
  let seenAuth: string | undefined;
  const { fetchImpl, calls } = mockFetch((_url, init) => {
    seenAuth = new Headers(init?.headers).get('authorization') ?? undefined;
    return json(SEARCH_FIXTURE);
  });

  const provider = new PexelsVideoProvider({ apiKey: 'test-key', fetchImpl });
  const result = await provider.find(REQUEST);

  await t.test('skips the portrait and the too-short clips', () => {
    // 1001 is portrait, 1002 is 2s long, so 1003 is the first suitable result.
    assert.equal(result?.downloadUrl, 'https://cdn.example/tractor-1080.mp4');
    assert.equal(result?.sourceDurationSec, 9);
  });

  await t.test('carries Pexels attribution into the timeline', () => {
    assert.equal(result?.kind, 'video');
    assert.match(result?.credit ?? '', /Pexels \/ Ada Farmer/);
  });

  await t.test('sends the query and the key', () => {
    assert.equal(seenAuth, 'test-key');
    assert.match(calls[0] ?? '', /query=1950s\+American\+farm/);
    assert.match(calls[0] ?? '', /orientation=landscape/);
  });
});

test('returns null when nothing is suitable, so the next provider runs', async () => {
  const { fetchImpl } = mockFetch(() => json({ videos: [] }));
  const warnings: string[] = [];

  const provider = new PexelsVideoProvider({
    apiKey: 'test-key',
    fetchImpl,
    onWarn: (message) => warnings.push(message),
  });

  assert.equal(await provider.find(REQUEST), null);
  assert.equal(warnings.length, 1);
});

test('degrades to null on a rate limit rather than failing the render', async () => {
  const { fetchImpl } = mockFetch(() => new Response('slow down', { status: 429 }));
  const provider = new PexelsVideoProvider({ apiKey: 'test-key', fetchImpl });

  assert.equal(await provider.find(REQUEST), null);
});

test('throws on a rejected key, because that is a misconfiguration', async () => {
  const { fetchImpl } = mockFetch(() => new Response('nope', { status: 401 }));
  const provider = new PexelsVideoProvider({ apiKey: 'bad-key', fetchImpl });

  await assert.rejects(() => provider.find(REQUEST), /PEXELS_API_KEY/);
});

test('survives a network error', async () => {
  const fetchImpl = (async () => {
    throw new Error('ECONNRESET');
  }) as unknown as typeof fetch;

  const provider = new PexelsVideoProvider({ apiKey: 'test-key', fetchImpl });
  assert.equal(await provider.find(REQUEST), null);
});

test('only claims stock_video', () => {
  const provider = new PexelsVideoProvider({ apiKey: 'test-key' });

  assert.equal(provider.supports('stock_video'), true);
  assert.equal(provider.supports('stock_image'), false);
  assert.equal(provider.supports('text_card'), false);
});

test('selectVideoFile prefers the narrowest rendition at or above the target', () => {
  const files = [
    { file_type: 'video/mp4', width: 640, link: 'a' },
    { file_type: 'video/mp4', width: 1920, link: 'b' },
    { file_type: 'video/mp4', width: 3840, link: 'c' },
  ];

  assert.equal(selectVideoFile(files, 1920, 1280)?.link, 'b');
  assert.equal(selectVideoFile(files, 2560, 1280)?.link, 'c', 'falls back to the widest');
  assert.equal(selectVideoFile(files, 1920, 4000), null, 'nothing sharp enough');
  assert.equal(
    selectVideoFile([{ file_type: 'video/quicktime', width: 1920, link: 'd' }], 1920, 1280),
    null,
    'non-mp4 renditions are ignored',
  );
});
