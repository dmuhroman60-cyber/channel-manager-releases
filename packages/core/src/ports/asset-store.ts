export interface StoredAsset {
  /** Stable key, e.g. `audio/scene_001.wav`. */
  key: string;
  /** What goes into `Timeline.*.src`: public-relative path today, URL under S3. */
  src: string;
  /** Absolute local path, when the backing store is a filesystem. */
  localPath?: string;
}

/** Where generated and downloaded media lives. Local FS now, S3 later. */
export interface AssetStore {
  putBytes(key: string, data: Uint8Array): Promise<StoredAsset>;
  putFile(key: string, sourcePath: string): Promise<StoredAsset>;
  /** Downloads a remote asset into the store. */
  putRemote(key: string, url: string): Promise<StoredAsset>;
}
