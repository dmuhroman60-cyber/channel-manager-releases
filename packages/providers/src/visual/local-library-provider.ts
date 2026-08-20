import { readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import type { ResolvedVisual, VisualProvider, VisualRequest, VisualType } from '@avp/core';
import { keywords } from '@avp/core';

const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov']);
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

/**
 * Serves visuals from a folder of sample media on disk. Matching is a simple
 * keyword overlap against the file name - good enough to prove the pipeline, and
 * the exact same shape a Pexels provider will implement in phase 2.
 */
export class LocalLibraryVisualProvider implements VisualProvider {
  readonly name = 'local-library';
  private readonly directory: string;
  private cache: string[] | null = null;

  constructor(directory: string) {
    this.directory = directory;
  }

  supports(type: VisualType): boolean {
    return type === 'stock_video' || type === 'stock_image' || type === 'ai_image';
  }

  async find(request: VisualRequest): Promise<ResolvedVisual | null> {
    const files = await this.list();
    if (files.length === 0) return null;

    const wanted = new Set(keywords(request.query, 8));
    const preferVideo = request.type === 'stock_video';

    let best: { file: string; score: number } | null = null;
    for (const file of files) {
      const tokens = keywords(file.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '), 8);
      let score = tokens.filter((token) => wanted.has(token)).length;
      if (score > 0 && preferVideo === VIDEO_EXTENSIONS.has(extname(file).toLowerCase())) {
        score += 0.5;
      }
      if (score > 0 && (best === null || score > best.score)) best = { file, score };
    }

    if (!best) return null;

    return {
      kind: VIDEO_EXTENSIONS.has(extname(best.file).toLowerCase()) ? 'video' : 'image',
      filePath: join(this.directory, best.file),
      credit: `local library / ${best.file}`,
    };
  }

  private async list(): Promise<string[]> {
    if (this.cache) return this.cache;
    try {
      const entries = await readdir(this.directory);
      this.cache = entries.filter((entry) => {
        const ext = extname(entry).toLowerCase();
        return VIDEO_EXTENSIONS.has(ext) || IMAGE_EXTENSIONS.has(ext);
      });
    } catch {
      this.cache = [];
    }
    return this.cache;
  }
}
