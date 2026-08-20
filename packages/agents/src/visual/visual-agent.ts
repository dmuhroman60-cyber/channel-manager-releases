import { extname } from 'node:path';
import type {
  AssetStore,
  ResolvedVisual,
  ScenePlan,
  TimelineVisual,
  VisualProvider,
} from '@avp/core';

export interface SceneVisual {
  sceneId: string;
  visual: TimelineVisual;
  providerName: string;
}

const DEFAULT_EXTENSION: Record<string, string> = {
  video: '.mp4',
  image: '.jpg',
};

/**
 * Resolves each scene's visual *request* into a concrete asset by asking each
 * registered provider in order. Adding Pexels or an image generator later means
 * prepending a provider here; nothing downstream changes.
 */
export class VisualAgent {
  readonly name = 'visual';

  constructor(
    private readonly providers: VisualProvider[],
    private readonly assets: AssetStore,
  ) {}

  async resolve(plan: ScenePlan): Promise<SceneVisual[]> {
    const resolved: SceneVisual[] = [];

    for (const scene of plan.scenes) {
      let found: SceneVisual | null = null;

      for (const provider of this.providers) {
        if (!provider.supports(scene.visual.type)) continue;

        const candidate = await provider.find(scene.visual);
        if (!candidate) continue;

        const src = await this.ingest(scene.id, candidate);

        found = {
          sceneId: scene.id,
          providerName: provider.name,
          visual: {
            kind: candidate.kind,
            fit: 'cover',
            ...(src ? { src } : {}),
            ...(candidate.sourceDurationSec
              ? { sourceDurationSec: candidate.sourceDurationSec }
              : {}),
            ...(candidate.text ? { text: candidate.text } : {}),
            ...(candidate.palette ? { palette: candidate.palette } : {}),
            ...(candidate.credit ? { credit: candidate.credit } : {}),
          },
        };
        break;
      }

      if (!found) {
        throw new Error(
          `No visual provider could resolve ${scene.id} (query: "${scene.visual.query}"). ` +
            'Register a fallback provider such as GeneratedCardVisualProvider.',
        );
      }

      resolved.push(found);
    }

    return resolved;
  }

  /**
   * Moves whatever the provider found into the job's asset store. Remote assets
   * are downloaded rather than hot-linked, so a render never depends on a third
   * party staying up.
   */
  private async ingest(sceneId: string, candidate: ResolvedVisual): Promise<string | undefined> {
    if (candidate.filePath) {
      const key = `visuals/${sceneId}${extname(candidate.filePath)}`;
      return (await this.assets.putFile(key, candidate.filePath)).src;
    }

    if (candidate.downloadUrl) {
      const key = `visuals/${sceneId}${extensionFor(candidate)}`;
      return (await this.assets.putRemote(key, candidate.downloadUrl)).src;
    }

    return candidate.url;
  }
}

/** Query strings are common on CDN links, so the pathname is the only safe source. */
function extensionFor(candidate: ResolvedVisual): string {
  const fallback = DEFAULT_EXTENSION[candidate.kind] ?? '.bin';
  if (!candidate.downloadUrl) return fallback;

  try {
    const extension = extname(new URL(candidate.downloadUrl).pathname);
    return /^\.[a-z0-9]{2,4}$/i.test(extension) ? extension.toLowerCase() : fallback;
  } catch {
    return fallback;
  }
}
