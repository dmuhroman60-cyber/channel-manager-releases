import type { AssetStore, TtsProvider, VisualProvider } from '@avp/core';
import type { DirectorAgent } from '@avp/agents';
import { HeuristicDirectorAgent, LlmDirectorAgent } from '@avp/agents';
import {
  ElevenLabsTtsProvider,
  GeneratedCardVisualProvider,
  LocalAssetStore,
  LocalLibraryVisualProvider,
  OpenAiLlmProvider,
  PexelsVideoProvider,
  SilentTtsProvider,
} from '@avp/providers';

export interface PipelineConfig {
  fps: number;
  width: number;
  height: number;
  assetLibraryDir: string;
  voiceId?: string;
  pexelsApiKey?: string;
  pexelsBaseUrl?: string;
}

export function readConfig(env: NodeJS.ProcessEnv, assetLibraryDir: string): PipelineConfig {
  return {
    fps: toInt(env.VIDEO_FPS, 30),
    width: toInt(env.VIDEO_WIDTH, 1920),
    height: toInt(env.VIDEO_HEIGHT, 1080),
    assetLibraryDir,
    ...(env.ELEVENLABS_VOICE_ID ? { voiceId: env.ELEVENLABS_VOICE_ID } : {}),
    ...(env.PEXELS_API_KEY ? { pexelsApiKey: env.PEXELS_API_KEY } : {}),
    ...(env.PEXELS_BASE_URL ? { pexelsBaseUrl: env.PEXELS_BASE_URL } : {}),
  };
}

/**
 * Chooses an adapter for every port based on which credentials are present.
 * Missing credentials degrade to an offline stand-in rather than failing, so the
 * pipeline is always runnable end to end.
 */
export function createDirector(
  env: NodeJS.ProcessEnv,
  onWarn?: (message: string) => void,
): DirectorAgent {
  if (!env.OPENAI_API_KEY) return new HeuristicDirectorAgent();

  return new LlmDirectorAgent(
    new OpenAiLlmProvider({
      apiKey: env.OPENAI_API_KEY,
      ...(env.OPENAI_MODEL ? { model: env.OPENAI_MODEL } : {}),
      ...(env.OPENAI_BASE_URL ? { baseUrl: env.OPENAI_BASE_URL } : {}),
      ...(onWarn ? { onWarn } : {}),
    }),
    { ...(onWarn ? { onWarn } : {}) },
  );
}

export function createTts(env: NodeJS.ProcessEnv, onWarn?: (message: string) => void): TtsProvider {
  if (!env.ELEVENLABS_API_KEY) return new SilentTtsProvider();

  return new ElevenLabsTtsProvider({
    apiKey: env.ELEVENLABS_API_KEY,
    ...(env.ELEVENLABS_VOICE_ID ? { voiceId: env.ELEVENLABS_VOICE_ID } : {}),
    ...(env.ELEVENLABS_MODEL_ID ? { modelId: env.ELEVENLABS_MODEL_ID } : {}),
    ...(onWarn ? { onWarn } : {}),
  });
}

/**
 * Order matters: the first provider that returns a match wins. Pexels goes first
 * when a key is configured, the bundled sample library catches everything it
 * cannot serve, and generated cards guarantee every scene resolves.
 */
export function createVisualProviders(
  config: PipelineConfig,
  onWarn?: (message: string) => void,
): VisualProvider[] {
  const providers: VisualProvider[] = [];

  if (config.pexelsApiKey) {
    providers.push(
      new PexelsVideoProvider({
        apiKey: config.pexelsApiKey,
        targetWidth: config.width,
        ...(config.pexelsBaseUrl ? { baseUrl: config.pexelsBaseUrl } : {}),
        ...(onWarn ? { onWarn } : {}),
      }),
    );
  }

  providers.push(new LocalLibraryVisualProvider(config.assetLibraryDir));
  providers.push(new GeneratedCardVisualProvider());
  return providers;
}

export function createAssetStore(publicDir: string): AssetStore {
  return new LocalAssetStore(publicDir);
}

function toInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}
