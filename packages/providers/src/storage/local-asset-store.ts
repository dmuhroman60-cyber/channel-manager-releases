import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { AssetStore, StoredAsset } from '@avp/core';

/**
 * Filesystem-backed store rooted at the render job's public directory, so keys
 * double as the relative `src` values Remotion resolves. Swapping in S3 means
 * implementing the same two methods and returning absolute URLs.
 */
export class LocalAssetStore implements AssetStore {
  constructor(private readonly rootDir: string) {}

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

  private async prepare(key: string): Promise<string> {
    const target = join(this.rootDir, key);
    await mkdir(dirname(target), { recursive: true });
    return target;
  }
}
