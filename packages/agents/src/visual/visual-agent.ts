import { extname } from 'node:path';
import type {
  AssetStore,
  ResolvedVisual,
  ScenePlan,
  TimelineVisual,
  VisualProvider,
  VisualRequest,
} from '@avp/core';

export interface SceneVisual {
  sceneId: string;
  visual: TimelineVisual;
  providerName: string;
  /** Absent for the scene's base visual; set for a segment's own visual. */
  segmentIndex?: number;
  slot?: 'primary' | 'secondary';
}

const DEFAULT_EXTENSION: Record<string, string> = {
  video: '.mp4',
  image: '.jpg',
};

/**
 * Resolves every visual a plan refers to - the scene's base visual plus any that
 * individual segments name - by asking each registered provider in order.
 *
 * Identical requests are resolved once and shared. A scene that cuts back and
 * forth between two images asks for the same query several times, and neither a
 * stock API nor the disk should see that twice.
 */
export class VisualAgent {
  readonly name = 'visual';

  constructor(
    private readonly providers: VisualProvider[],
    private readonly assets: AssetStore,
  ) {}

  async resolve(plan: ScenePlan): Promise<SceneVisual[]> {
    const resolved: SceneVisual[] = [];
    const cache = new Map<string, { visual: TimelineVisual; providerName: string }>();

    for (const scene of plan.scenes) {
      resolved.push({
        sceneId: scene.id,
        ...(await this.resolveRequest(scene.visual, scene.id, scene.id, cache)),
      });

      for (const [index, segment] of scene.segments.entries()) {
        const suffix = `${scene.id}_s${String(index + 1).padStart(2, '0')}`;

        if (segment.visual) {
          resolved.push({
            sceneId: scene.id,
            segmentIndex: index,
            slot: 'primary',
            ...(await this.resolveRequest(segment.visual, scene.id, suffix, cache)),
          });
        }

        if (segment.secondaryVisual) {
          resolved.push({
            sceneId: scene.id,
            segmentIndex: index,
            slot: 'secondary',
            ...(await this.resolveRequest(segment.secondaryVisual, scene.id, `${suffix}_b`, cache)),
          });
        }
      }
    }

    return resolved;
  }

  private async resolveRequest(
    request: VisualRequest,
    sceneId: string,
    assetKey: string,
    cache: Map<string, { visual: TimelineVisual; providerName: string }>,
  ): Promise<{ visual: TimelineVisual; providerName: string }> {
    const cacheKey = `${request.type}:${request.query}:${request.text ?? ''}`;
    const cached = cache.get(cacheKey);
    if (cached) return cached;

    for (const provider of this.providers) {
      if (!provider.supports(request.type)) continue;

      const candidate = await provider.find(request);
      if (!candidate) continue;

      const src = await this.ingest(assetKey, candidate);
      const entry = {
        providerName: provider.name,
        visual: {
          kind: candidate.kind,
          fit: 'cover' as const,
          ...(src ? { src } : {}),
          ...(candidate.sourceDurationSec
            ? { sourceDurationSec: candidate.sourceDurationSec }
            : {}),
          ...(candidate.text ? { text: candidate.text } : {}),
          ...(candidate.palette ? { palette: candidate.palette } : {}),
          ...(candidate.credit ? { credit: candidate.credit } : {}),
        },
      };

      cache.set(cacheKey, entry);
      return entry;
    }

    throw new Error(
      `No visual provider could resolve ${sceneId} (query: "${request.query}"). ` +
        'Register a fallback provider such as GeneratedCardVisualProvider.',
    );
  }

  /**
   * Moves whatever the provider found into the job's asset store. Remote assets
   * are downloaded rather than hot-linked, so a render never depends on a third
   * party staying up.
   */
  private async ingest(assetKey: string, candidate: ResolvedVisual): Promise<string | undefined> {
    if (candidate.filePath) {
      const key = `visuals/${assetKey}${extname(candidate.filePath)}`;
      return (await this.assets.putFile(key, candidate.filePath)).src;
    }

    if (candidate.downloadUrl) {
      const key = `visuals/${assetKey}${extensionFor(candidate)}`;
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
