import type { SynthesizeRequest, SynthesizedSpeech, TtsProvider } from '@avp/core';
import { pcm16DurationSec, pcm16ToWav } from './wav.js';

export interface ElevenLabsOptions {
  apiKey: string;
  voiceId?: string;
  modelId?: string;
}

const SAMPLE_RATE = 24_000;

/**
 * Requests raw PCM rather than MP3 so the exact duration is arithmetic instead of
 * a container parse - the timeline is built from these numbers.
 */
export class ElevenLabsTtsProvider implements TtsProvider {
  readonly name = 'elevenlabs';
  private readonly apiKey: string;
  private readonly voiceId: string;
  private readonly modelId: string;

  constructor(options: ElevenLabsOptions) {
    this.apiKey = options.apiKey;
    this.voiceId = options.voiceId ?? '21m00Tcm4TlvDq8ikWAM';
    this.modelId = options.modelId ?? 'eleven_multilingual_v2';
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizedSpeech> {
    const voiceId = request.voiceId ?? this.voiceId;
    const url =
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}` +
      `?output_format=pcm_${SAMPLE_RATE}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'xi-api-key': this.apiKey,
        accept: 'audio/pcm',
      },
      body: JSON.stringify({
        text: request.text,
        model_id: this.modelId,
        voice_settings: { stability: 0.5, similarity_boost: 0.75 },
      }),
    });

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
}
