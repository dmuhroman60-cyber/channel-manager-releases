import type { SynthesizeRequest, SynthesizedSpeech, TtsProvider } from '@avp/core';
import { estimateSpeechDuration, estimateWordTimings } from '@avp/core';
import { pcm16ToWav } from './wav.js';

/**
 * Offline stand-in for a real TTS service: emits silence of the length the
 * narration *would* take to read. The video has correct pacing and structure but
 * no audible voice, which keeps the render pipeline testable without API keys.
 */
export class SilentTtsProvider implements TtsProvider {
  readonly name = 'silent';
  private readonly sampleRate: number;

  constructor(sampleRate = 24_000) {
    this.sampleRate = sampleRate;
  }

  async synthesize(request: SynthesizeRequest): Promise<SynthesizedSpeech> {
    const durationSec = estimateSpeechDuration(request.text);
    const samples = Math.round(durationSec * this.sampleRate);
    const pcm = new Uint8Array(samples * 2); // zero-filled = silence
    return {
      data: pcm16ToWav(pcm, this.sampleRate),
      extension: 'wav',
      durationSec,
      wordTimings: estimateWordTimings(request.text, durationSec),
    };
  }
}
