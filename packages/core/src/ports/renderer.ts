import type { Timeline } from '../schema/timeline.js';

export interface RenderRequest {
  timeline: Timeline;
  /** Root that `Timeline.*.src` relative paths resolve against. */
  publicDir: string;
  outputPath: string;
  onProgress?: (progress: number) => void;
}

export interface RenderResult {
  outputPath: string;
  durationSec: number;
}

export interface VideoRenderer {
  readonly name: string;
  render(request: RenderRequest): Promise<RenderResult>;
}
