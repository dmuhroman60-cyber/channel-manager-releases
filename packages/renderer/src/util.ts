import { staticFile } from 'remotion';

/**
 * Timeline `src` values are either absolute URLs (S3, stock CDNs) or paths
 * relative to the job's public directory. This is the single place that knows.
 */
export function resolveSrc(src: string): string {
  return /^https?:\/\//.test(src) ? src : staticFile(src);
}
