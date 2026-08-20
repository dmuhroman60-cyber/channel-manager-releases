import type {
  SynthesizeRequest,
  SynthesizedSpeech,
  TtsProvider,
  WordTiming,
} from '@avp/core';
import { pcm16DurationSec, pcm16ToWav } from './wav.js';

export interface ElevenLabsOptions {
  apiKey: string;
  voiceId?: string;
  modelId?: string;
  /** Injection point for tests. */
  fetchImpl?: typeof fetch;
  onWarn?: (message: string) => void;
}

const SAMPLE_RATE = 24_000;
const BASE_URL = 'https://api.elevenlabs.io/v1/text-to-speech';

interface AlignmentResponse {
  audio_base64?: string;
  alignment?: {
    characters?: string[];
    character_start_times_seconds?: number[];
    character_end_times_seconds?: number[];
  };
}

/**
 * Requests raw PCM rather than MP3 so the exact duration is arithmetic instead of
 * a container parse - the timeline is built from these numbers.
 *
 * The `with-timestamps` endpoint is tried first because it returns character
 * alignment, which becomes real subtitle timing. If it is unavailable the plain
 * endpoint is used and subtitles fall back to a proportional estimate.
 */
export class ElevenLabsTtsProvider implements TtsProvider {
  readonly name = 'elevenlabs';

  private readonly apiKey: string;
  private readonly voiceId: string;
  private readonly modelId: string;
  private readonly fetchImpl: typeof fetch;
  private readonly onWarn: (message: string) => void;

  constructor(options: ElevenLabsOptions) {
    this.apiKey = options.apiKey;
    this.voiceId = options.voiceId ?? '21m00Tcm4TlvDq8ikWAM';
    this.modelId = options.modelId ?? 'eleven_multilingual_v2';
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.onWarn = options.onWarn ?? (() => {});
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizedSpeech> {
    const voiceId = request.voiceId ?? this.voiceId;

    const timestamped = await this.synthesizeWithTimestamps(request.text, voiceId);
    if (timestamped) return timestamped;

    return this.synthesizePlain(request.text, voiceId);
  }

  private async synthesizeWithTimestamps(
    text: string,
    voiceId: string,
  ): Promise<SynthesizedSpeech | null> {
    const response = await this.post(`${BASE_URL}/${voiceId}/with-timestamps`, text, 'json');

    if (!response.ok) {
      this.onWarn(
        `elevenlabs: with-timestamps unavailable (${response.status}), ` +
          'falling back to estimated subtitle timing',
      );
      return null;
    }

    const body = (await response.json()) as AlignmentResponse;
    if (!body.audio_base64) return null;

    const pcm = new Uint8Array(Buffer.from(body.audio_base64, 'base64'));
    return {
      data: pcm16ToWav(pcm, SAMPLE_RATE),
      extension: 'wav',
      durationSec: pcm16DurationSec(pcm.byteLength, SAMPLE_RATE),
      wordTimings: charactersToWords(
        body.alignment?.characters ?? [],
        body.alignment?.character_start_times_seconds ?? [],
        body.alignment?.character_end_times_seconds ?? [],
      ),
    };
  }

  private async synthesizePlain(text: string, voiceId: string): Promise<SynthesizedSpeech> {
    const response = await this.post(`${BASE_URL}/${voiceId}`, text, 'audio/pcm');
    if (!response.ok) {
      throw new Error(`ElevenLabs request failed (${response.status}): ${await response.text()}`);
    }

    const pcm = new Uint8Array(await response.arrayBuffer());
    return {
      data: pcm16ToWav(pcm, SAMPLE_RATE),
      extension: 'wav',
      durationSec: pcm16DurationSec(pcm.byteLength, SAMPLE_RATE),
    };
  }

  private post(url: string, text: string, accept: string): Promise<Response> {
    return this.fetchImpl(`${url}?output_format=pcm_${SAMPLE_RATE}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'xi-api-key': this.apiKey,
        accept,
      },
      body: JSON.stringify({
        text,
        model_id: this.modelId,
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      }),
    });
  }
}

/**
 * ElevenLabs reports timing per character; subtitles are built from words, so
 * consecutive non-whitespace characters are collapsed into one.
 */
export function charactersToWords(
  characters: string[],
  startTimes: number[],
  endTimes: number[],
): WordTiming[] {
  const words: WordTiming[] = [];
  let current = '';
  let startSec = 0;
  let endSec = 0;

  const flush = (): void => {
    if (current.trim().length > 0) words.push({ word: current, startSec, endSec });
    current = '';
  };

  for (let i = 0; i < characters.length; i++) {
    const character = characters[i]!;

    if (/\s/.test(character)) {
      flush();
      continue;
    }

    if (current.length === 0) startSec = startTimes[i] ?? endSec;
    current += character;
    endSec = endTimes[i] ?? startSec;
  }

  flush();
  return words;
}
