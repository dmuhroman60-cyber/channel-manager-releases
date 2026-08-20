export interface WordTiming {
  word: string;
  /** Seconds from the start of this narration clip. */
  startSec: number;
  endSec: number;
}

export interface SynthesizedSpeech {
  data: Uint8Array;
  extension: 'wav' | 'mp3';
  /** Exact duration of the returned audio. The timeline is built from this. */
  durationSec: number;
  /**
   * Word-level timings when the provider reports them. Subtitles fall back to a
   * proportional estimate when they are absent, so this stays optional.
   */
  wordTimings?: WordTiming[];
}

export interface SynthesizeRequest {
  text: string;
  voiceId?: string;
}

export interface TtsProvider {
  readonly name: string;
  synthesize(request: SynthesizeRequest): Promise<SynthesizedSpeech>;
}
