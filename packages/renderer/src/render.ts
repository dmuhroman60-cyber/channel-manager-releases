import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import { ensureBrowser, renderMedia, selectComposition } from '@remotion/renderer';
import type { RenderRequest, RenderResult, VideoRenderer } from '@avp/core';
import { MAIN_COMPOSITION_ID } from './constants.js';

const ENTRY_POINT = fileURLToPath(new URL('./entry.tsx', import.meta.url));

export interface RemotionRendererOptions {
  /** h264 keeps the output playable everywhere; swap per delivery target later. */
  codec?: 'h264' | 'h265' | 'vp8' | 'vp9';
  /**
   * Path to an existing Chrome/Chromium headless binary. Set it in sandboxes and
   * CI images where Remotion cannot download its own copy; leave it unset locally.
   */
  browserExecutable?: string;
  crf?: number;
  concurrency?: number;
  onBundleProgress?: (percent: number) => void;
}

export class RemotionRenderer implements VideoRenderer {
  readonly name = 'remotion';
  private bundleCache = new Map<string, string>();

  constructor(private readonly options: RemotionRendererOptions = {}) {}

  async render(request: RenderRequest): Promise<RenderResult> {
    const browserExecutable = this.options.browserExecutable ?? null;
    await ensureBrowser({ browserExecutable });
    await mkdir(dirname(resolve(request.outputPath)), { recursive: true });

    const serveUrl = await this.getBundle(request.publicDir);
    const inputProps = { timeline: request.timeline };

    const composition = await selectComposition({
      serveUrl,
      id: MAIN_COMPOSITION_ID,
      inputProps,
      browserExecutable,
    });

    await renderMedia({
      composition,
      serveUrl,
      codec: this.options.codec ?? 'h264',
      crf: this.options.crf ?? 20,
      concurrency: this.options.concurrency ?? null,
      outputLocation: request.outputPath,
      inputProps,
      browserExecutable,
      onProgress: ({ progress }) => request.onProgress?.(progress),
    });

    return {
      outputPath: request.outputPath,
      durationSec: request.timeline.durationInFrames / request.timeline.fps,
    };
  }

  /** Bundling is the slow part, so reuse it per public directory. */
  private async getBundle(publicDir: string): Promise<string> {
    const cached = this.bundleCache.get(publicDir);
    if (cached) return cached;

    const serveUrl = await bundle({
      entryPoint: ENTRY_POINT,
      publicDir,
      onProgress: (percent) => this.options.onBundleProgress?.(percent),
      // The repo uses ESM-style `./x.js` imports in TypeScript sources; webpack
      // needs to be told that those map onto the `.ts`/`.tsx` files on disk.
      webpackOverride: (config) => ({
        ...config,
        resolve: {
          ...config.resolve,
          extensionAlias: { '.js': ['.ts', '.tsx', '.js'] },
        },
      }),
    });

    this.bundleCache.set(publicDir, serveUrl);
    return serveUrl;
  }
}
