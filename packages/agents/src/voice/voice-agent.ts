import type { AssetStore, ScenePlan, TtsProvider } from '@avp/core';

export interface NarrationClip {
  sceneId: string;
  /** Value for `Timeline.audio[].src`. */
  src: string;
  /** Measured duration of the synthesized audio, in seconds. */
  durationSec: number;
}

/**
 * Synthesizes one narration clip per scene and stores it. The measured durations
 * are what the timeline compiler uses - the Director's estimates are only a hint.
 */
export class VoiceAgent {
  readonly name = 'voice';

  constructor(
    private readonly tts: TtsProvider,
    private readonly assets: AssetStore,
  ) {}

  async narrate(plan: ScenePlan, voiceId?: string): Promise<NarrationClip[]> {
    const clips: NarrationClip[] = [];

    for (const scene of plan.scenes) {
      const speech = await this.tts.synthesize({ text: scene.narration, voiceId });
      const stored = await this.assets.putBytes(
        `audio/${scene.id}.${speech.extension}`,
        speech.data,
      );
      clips.push({ sceneId: scene.id, src: stored.src, durationSec: speech.durationSec });
    }

    return clips;
  }
}
