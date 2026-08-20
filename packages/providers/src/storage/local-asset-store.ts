import { createWriteStream } from 'node:fs';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { AssetStore, StoredAsset } from '@avp/core';

export interface LocalAssetStoreOptions {
  /** Refuses downloads larger than this. Stock clips are tens of megabytes. */
  maxDownloadBytes?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_MAX_DOWNLOAD_BYTES = 250 * 1024 * 1024;

/**
 * Filesystem-backed store rooted at the render job's public directory, so keys
 * double as the relative `src` values Remotion resolves. Swapping in S3 means
 * implementing the same three methods and returning absolute URLs.
 */
export class LocalAssetStore implements AssetStore {
  private readonly maxDownloadBytes: number;
  private readonly fetchImpl: typeof fetch;

  constructor(
    private readonly rootDir: string,
    options: LocalAssetStoreOptions = {},
  ) {
    this.maxDownloadBytes = options.maxDownloadBytes ?? DEFAULT_MAX_DOWNLOAD_BYTES;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async putBytes(key: string, data: Uint8Array): Promise<StoredAsset> {
    const target = await this.prepare(key);
    await writeFile(target, data);
    return { key, src: key, localPath: target };
  }

  async putFile(key: string, sourcePath: string): Promise<StoredAsset> {
    const target = await this.prepare(key);
    await copyFile(sourcePath, target);
    return { key, src: key, localPath: target };
  }

  async putRemote(key: string, url: string): Promise<StoredAsset> {
    const response = await this.fetchImpl(url);
    if (!response.ok || !response.body) {
      throw new Error(`Failed to download ${key} (${response.status} ${response.statusText})`);
    }

    const declaredLength = Number(response.headers.get('content-length') ?? '0');
    if (declaredLength > this.maxDownloadBytes) {
      throw new Error(
        `Refusing to download ${key}: ${declaredLength} bytes exceeds the ` +
          `${this.maxDownloadBytes} byte limit`,
      );
    }

    const target = await this.prepare(key);
    let written = 0;

    try {
      // Streamed rather than buffered: stock clips can be tens of megabytes and a
      // job may pull a dozen of them.
      await pipeline(
        Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]),
        async function* (source) {
          for await (const chunk of source) {
            written += (chunk as Buffer).byteLength;
            yield chunk;
          }
        },
        createWriteStream(target),
      );
    } catch (error) {
      await rm(target, { force: true });
      throw error;
    }

    if (written > this.maxDownloadBytes) {
      await rm(target, { force: true });
      throw new Error(`Download of ${key} exceeded the ${this.maxDownloadBytes} byte limit`);
    }

    return { key, src: key, localPath: target };
  }

  private async prepare(key: string): Promise<string> {
    const target = join(this.rootDir, key);
    await mkdir(dirname(target), { recursive: true });
    return target;
  }
}
