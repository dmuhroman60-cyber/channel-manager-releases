import type { ScenePlan } from '@avp/core';

export interface DirectorInput {
  script: string;
  title?: string;
  /** Soft target for the finished video, in seconds. */
  targetDurationSec?: number;
}

/**
 * Turns a raw script into a scene plan. Two implementations ship today: an LLM
 * one and an offline heuristic one, so the pipeline runs without any API key.
 */
export interface DirectorAgent {
  readonly name: string;
  plan(input: DirectorInput): Promise<ScenePlan>;
}
