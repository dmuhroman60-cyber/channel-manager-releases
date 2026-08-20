import type { ResolvedVisual, VisualProvider, VisualRequest, VisualType } from '@avp/core';

/** The subset of the Pexels video search response this provider relies on. */
export interface PexelsVideoFile {
  id?: number;
  quality?: string | null;
  file_type?: string;
  width?: number | null;
  height?: number | null;
  fps?: number | null;
  link?: string;
}

export interface PexelsVideo {
  id: number;
  width: number;
  height: number;
  /** Seconds, integer. */
  duration: number;
  url?: string;
  user?: { name?: string; url?: string };
  video_files?: PexelsVideoFile[];
}

export interface PexelsSearchResponse {
  videos?: PexelsVideo[];
}

export interface PexelsVideoProviderOptions {
  apiKey: string;
  orientation?: 'landscape' | 'portrait' | 'square';
  /** How many results to consider. Pexels orders them by relevance. */
  perPage?: number;
  minDurationSec?: number;
  maxDurationSec?: number;
  /** Preferred delivery width; the smallest file at or above this wins. */
  targetWidth?: number;
  /** Clips whose best file is narrower than this are rejected as too soft. */
  minWidth?: number;
  /** Override the API host, for a proxy or a local fake in tests. */
  baseUrl?: string;
  /** Injection point for tests. */
  fetchImpl?: typeof fetch;
  onWarn?: (message: string) => void;
}

const DEFAULT_BASE_URL = 'https://api.pexels.com';

const DEFAULTS = {
  orientation: 'landscape',
  perPage: 15,
  minDurationSec: 4,
  maxDurationSec: 60,
  targetWidth: 1920,
  minWidth: 1280,
} as const;

/**
 * Real stock footage from the Pexels video API.
 *
 * It only *finds* a clip - downloading is the AssetStore's job - so the provider
 * stays a pure lookup and the same shape works for any future stock source.
 *
 * Failure policy: a bad API key throws, because that is a misconfiguration the
 * operator must see. Everything else (rate limits, outages, no usable result)
 * returns null so the next provider in the chain takes over.
 */
export class PexelsVideoProvider implements VisualProvider {
  readonly name = 'pexels-video';

  private readonly apiKey: string;
  private readonly orientation: string;
  private readonly perPage: number;
  private readonly minDurationSec: number;
  private readonly maxDurationSec: number;
  private readonly targetWidth: number;
  private readonly minWidth: number;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly onWarn: (message: string) => void;

  constructor(options: PexelsVideoProviderOptions) {
    this.apiKey = options.apiKey;
    this.orientation = options.orientation ?? DEFAULTS.orientation;
    this.perPage = options.perPage ?? DEFAULTS.perPage;
    this.minDurationSec = options.minDurationSec ?? DEFAULTS.minDurationSec;
    this.maxDurationSec = options.maxDurationSec ?? DEFAULTS.maxDurationSec;
    this.targetWidth = options.targetWidth ?? DEFAULTS.targetWidth;
    this.minWidth = options.minWidth ?? DEFAULTS.minWidth;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.onWarn = options.onWarn ?? (() => {});
  }

  supports(type: VisualType): boolean {
    return type === 'stock_video';
  }

  async find(request: VisualRequest): Promise<ResolvedVisual | null> {
    const response = await this.search(request.query);
    if (!response) return null;

    for (const video of response.videos ?? []) {
      if (!this.isSuitable(video)) continue;

      const file = selectVideoFile(video.video_files ?? [], this.targetWidth, this.minWidth);
      if (!file?.link) continue;

      return {
        kind: 'video',
        downloadUrl: file.link,
        sourceDurationSec: video.duration,
        credit: formatCredit(video),
      };
    }

    this.onWarn(`pexels: no suitable clip for "${request.query}"`);
    return null;
  }

  private async search(query: string): Promise<PexelsSearchResponse | null> {
    const url = new URL(`${this.baseUrl}/videos/search`);
    url.searchParams.set('query', query);
    url.searchParams.set('per_page', String(this.perPage));
    url.searchParams.set('orientation', this.orientation);

    let response: Response;
    try {
      response = await this.fetchImpl(url.toString(), {
        headers: { Authorization: this.apiKey },
      });
    } catch (error) {
      this.onWarn(`pexels: request failed (${(error as Error).message})`);
      return null;
    }

    if (response.status === 401 || response.status === 403) {
      throw new Error(
        `Pexels rejected the API key (${response.status}). Check PEXELS_API_KEY.`,
      );
    }

    if (!response.ok) {
      this.onWarn(`pexels: search failed with status ${response.status}`);
      return null;
    }

    try {
      return (await response.json()) as PexelsSearchResponse;
    } catch {
      this.onWarn('pexels: response was not valid JSON');
      return null;
    }
  }

  private isSuitable(video: PexelsVideo): boolean {
    if (video.duration < this.minDurationSec || video.duration > this.maxDurationSec) {
      return false;
    }
    if (this.orientation === 'landscape' && video.width < video.height) return false;
    if (this.orientation === 'portrait' && video.height < video.width) return false;
    return true;
  }
}

/**
 * Picks the cheapest file that is still sharp enough: the narrowest rendition at
 * or above the target width, falling back to the widest available.
 */
export function selectVideoFile(
  files: PexelsVideoFile[],
  targetWidth: number,
  minWidth: number,
): PexelsVideoFile | null {
  const usable = files
    .filter((file) => Boolean(file.link) && (file.file_type ?? '').includes('mp4'))
    .filter((file) => (file.width ?? 0) >= minWidth)
    .sort((a, b) => (a.width ?? 0) - (b.width ?? 0));

  if (usable.length === 0) return null;

  return usable.find((file) => (file.width ?? 0) >= targetWidth) ?? usable[usable.length - 1]!;
}

/** Pexels asks for attribution; carrying it in the timeline keeps that possible. */
export function formatCredit(video: PexelsVideo): string {
  const author = video.user?.name ?? 'unknown';
  return video.url ? `Pexels / ${author} (${video.url})` : `Pexels / ${author}`;
}
