import type { VisualRequest, VisualType } from '../schema/scene-plan.js';
import type { VisualKind } from '../schema/timeline.js';

export interface ResolvedVisual {
  kind: VisualKind;
  /** Absolute path of a local file to be ingested by the AssetStore. */
  filePath?: string;
  /** Already-hosted asset; used as-is. */
  url?: string;
  text?: string;
  palette?: [string, string];
  credit?: string;
}

/**
 * A source of pictures: a stock API, an image generator, or the local sample
 * library. Providers are tried in order and the first non-null wins, so adding
 * Pexels later is a registration change, not a rewrite.
 */
export interface VisualProvider {
  readonly name: string;
  supports(type: VisualType): boolean;
  find(request: VisualRequest): Promise<ResolvedVisual | null>;
}
