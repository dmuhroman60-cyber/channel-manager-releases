import { extname } from 'node:path';
import type { AssetStore, ScenePlan, TimelineVisual, VisualProvider } from '@avp/core';

export interface SceneVisual {
  sceneId: string;
  visual: TimelineVisual;
  providerName: string;
}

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

        let src = candidate.url;
        if (candidate.filePath) {
          const key = `visuals/${scene.id}${extname(candidate.filePath)}`;
          src = (await this.assets.putFile(key, candidate.filePath)).src;
        }

        found = {
          sceneId: scene.id,
          providerName: provider.name,
          visual: {
            kind: candidate.kind,
            fit: 'cover',
            ...(src ? { src } : {}),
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
}
