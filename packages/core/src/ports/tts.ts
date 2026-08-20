export interface SynthesizedSpeech {
  data: Uint8Array;
  extension: 'wav' | 'mp3';
  /** Exact duration of the returned audio. The timeline is built from this. */
  durationSec: number;
}

export interface SynthesizeRequest {
  text: string;
  voiceId?: string;
}

export interface TtsProvider {
  readonly name: string;
  synthesize(request: SynthesizeRequest): Promise<SynthesizedSpeech>;
}
