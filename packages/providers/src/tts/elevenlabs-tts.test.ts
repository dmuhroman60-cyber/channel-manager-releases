import assert from 'node:assert/strict';
import test from 'node:test';
import { ElevenLabsTtsProvider, charactersToWords } from './elevenlabs-tts.js';

const SAMPLE_RATE = 24_000;

/** One second of silent 16-bit PCM, base64-encoded, as the API would return it. */
const ONE_SECOND_PCM_BASE64 = Buffer.alloc(SAMPLE_RATE * 2).toString('base64');

test('charactersToWords collapses character alignment into words', () => {
  const words = charactersToWords(
    ['H', 'i', ' ', 't', 'h', 'e', 'r', 'e'],
    [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7],
    [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.9],
  );

  assert.deepEqual(words, [
    { word: 'Hi', startSec: 0, endSec: 0.2 },
    { word: 'there', startSec: 0.3, endSec: 0.9 },
  ]);
});

test('charactersToWords tolerates empty alignment', () => {
  assert.deepEqual(charactersToWords([], [], []), []);
});

test('returns wav audio and word timings from the with-timestamps endpoint', async () => {
  const urls: string[] = [];
  const fetchImpl = (async (input: string | URL | Request) => {
    urls.push(input.toString());
    return new Response(
      JSON.stringify({
        audio_base64: ONE_SECOND_PCM_BASE64,
        alignment: {
          characters: ['H', 'i'],
          character_start_times_seconds: [0, 0.2],
          character_end_times_seconds: [0.2, 0.5],
        },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as unknown as typeof fetch;

  const provider = new ElevenLabsTtsProvider({ apiKey: 'k', fetchImpl });
  const speech = await provider.synthesize({ text: 'Hi' });

  assert.match(urls[0] ?? '', /with-timestamps\?output_format=pcm_24000/);
  assert.equal(speech.extension, 'wav');
  assert.equal(speech.durationSec, 1);
  // 44-byte WAV header in front of the PCM payload.
  assert.equal(speech.data.byteLength, 44 + SAMPLE_RATE * 2);
  assert.deepEqual(speech.wordTimings, [{ word: 'Hi', startSec: 0, endSec: 0.5 }]);
});

test('falls back to the plain endpoint when timestamps are unavailable', async () => {
  const urls: string[] = [];
  const warnings: string[] = [];

  const fetchImpl = (async (input: string | URL | Request) => {
    const url = input.toString();
    urls.push(url);
    if (url.includes('with-timestamps')) return new Response('not found', { status: 404 });
    return new Response(Buffer.alloc(SAMPLE_RATE), { status: 200 });
  }) as unknown as typeof fetch;

  const provider = new ElevenLabsTtsProvider({
    apiKey: 'k',
    fetchImpl,
    onWarn: (message) => warnings.push(message),
  });
  const speech = await provider.synthesize({ text: 'Hi' });

  assert.equal(urls.length, 2);
  assert.equal(speech.durationSec, 0.5);
  assert.equal(speech.wordTimings, undefined, 'no timings, so subtitles estimate instead');
  assert.match(warnings[0] ?? '', /falling back to estimated subtitle timing/);
});

test('throws when synthesis fails outright', async () => {
  const fetchImpl = (async () => new Response('boom', { status: 500 })) as unknown as typeof fetch;
  const provider = new ElevenLabsTtsProvider({ apiKey: 'k', fetchImpl });

  await assert.rejects(() => provider.synthesize({ text: 'Hi' }), /ElevenLabs request failed/);
});
