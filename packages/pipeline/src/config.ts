import type { AssetStore, TtsProvider, VisualProvider } from '@avp/core';
import type { DirectorAgent } from '@avp/agents';
import { HeuristicDirectorAgent, LlmDirectorAgent } from '@avp/agents';
import {
  ElevenLabsTtsProvider,
  GeneratedCardVisualProvider,
  LocalAssetStore,
  LocalLibraryVisualProvider,
  OpenAiLlmProvider,
  SilentTtsProvider,
} from '@avp/providers';

export interface PipelineConfig {
  fps: number;
  width: number;
  height: number;
  assetLibraryDir: string;
  voiceId?: string;
}

export function readConfig(env: NodeJS.ProcessEnv, assetLibraryDir: string): PipelineConfig {
  return {
    fps: toInt(env.VIDEO_FPS, 30),
    width: toInt(env.VIDEO_WIDTH, 1920),
    height: toInt(env.VIDEO_HEIGHT, 1080),
    assetLibraryDir,
    ...(env.ELEVENLABS_VOICE_ID ? { voiceId: env.ELEVENLABS_VOICE_ID } : {}),
  };
}

/**
 * Chooses an adapter for every port based on which credentials are present.
 * Missing credentials degrade to an offline stand-in rather than failing, so the
 * pipeline is always runnable end to end.
 */
export function createDirector(env: NodeJS.ProcessEnv): DirectorAgent {
  if (!env.OPENAI_API_KEY) return new HeuristicDirectorAgent();

  return new LlmDirectorAgent(
    new OpenAiLlmProvider({
      apiKey: env.OPENAI_API_KEY,
      ...(env.OPENAI_MODEL ? { model: env.OPENAI_MODEL } : {}),
      ...(env.OPENAI_BASE_URL ? { baseUrl: env.OPENAI_BASE_URL } : {}),
    }),
  );
}

export function createTts(env: NodeJS.ProcessEnv): TtsProvider {
  if (!env.ELEVENLABS_API_KEY) return new SilentTtsProvider();

  return new ElevenLabsTtsProvider({
    apiKey: env.ELEVENLABS_API_KEY,
    ...(env.ELEVENLABS_VOICE_ID ? { voiceId: env.ELEVENLABS_VOICE_ID } : {}),
    ...(env.ELEVENLABS_MODEL_ID ? { modelId: env.ELEVENLABS_MODEL_ID } : {}),
  });
}

/** Order matters: first provider that returns a match wins. */
export function createVisualProviders(config: PipelineConfig): VisualProvider[] {
  return [
    new LocalLibraryVisualProvider(config.assetLibraryDir),
    new GeneratedCardVisualProvider(),
  ];
}

export function createAssetStore(publicDir: string): AssetStore {
  return new LocalAssetStore(publicDir);
}

function toInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}
