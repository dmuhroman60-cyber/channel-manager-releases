import { z } from 'zod';
import { AnimationSchema, TransitionTypeSchema } from './scene-plan.js';

/**
 * The Timeline is the *technical* document: fully resolved, frame-accurate and
 * deterministic. Remotion renders exactly this and nothing else - no LLM, no
 * network lookups and no guesswork happen during rendering.
 *
 * Every `src` is either an absolute URL or a path relative to the render job's
 * public directory (which is how local files become S3 URLs later without a
 * schema change).
 */

export const VisualKindSchema = z.enum(['video', 'image', 'text_card']);
export type VisualKind = z.infer<typeof VisualKindSchema>;

export const TimelineVisualSchema = z.object({
  kind: VisualKindSchema,
  src: z.string().optional(),
  fit: z.enum(['cover', 'contain']).default('cover'),
  /** Rendered headline, used by `text_card`. */
  text: z.string().optional(),
  /** Two hex colours for the generated background gradient. */
  palette: z.tuple([z.string(), z.string()]).optional(),
  /** Attribution string, required by most stock licences. */
  credit: z.string().optional(),
});
export type TimelineVisual = z.infer<typeof TimelineVisualSchema>;

export const TimelineOverlaySchema = z.object({
  type: z.enum(['title', 'lower_third', 'caption']),
  text: z.string(),
  /** Absolute, in frames, from the start of the composition. */
  startFrame: z.number().int().min(0),
  durationInFrames: z.number().int().positive(),
});
export type TimelineOverlay = z.infer<typeof TimelineOverlaySchema>;

export const TimelineSceneSchema = z.object({
  id: z.string(),
  /** Back-reference into the ScenePlan, so edits can round-trip. */
  sourceSceneId: z.string(),
  startFrame: z.number().int().min(0),
  durationInFrames: z.number().int().positive(),
  visual: TimelineVisualSchema,
  animation: AnimationSchema,
  transitionIn: z.object({
    type: TransitionTypeSchema,
    durationInFrames: z.number().int().min(0),
  }),
  overlays: z.array(TimelineOverlaySchema).default([]),
  /** Kept for debugging and for future subtitle generation. */
  narration: z.string().default(''),
});
export type TimelineScene = z.infer<typeof TimelineSceneSchema>;

/** One flat track list. Music and SFX slot in later with no schema change. */
export const AudioClipSchema = z.object({
  role: z.enum(['narration', 'music', 'sfx']),
  src: z.string(),
  startFrame: z.number().int().min(0),
  durationInFrames: z.number().int().positive(),
  volume: z.number().min(0).max(1).default(1),
});
export type AudioClip = z.infer<typeof AudioClipSchema>;

export const TimelineSchema = z.object({
  version: z.literal(1).default(1),
  id: z.string(),
  title: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  fps: z.number().int().positive(),
  durationInFrames: z.number().int().positive(),
  background: z.string().default('#000000'),
  scenes: z.array(TimelineSceneSchema).min(1),
  audio: z.array(AudioClipSchema).default([]),
});
export type Timeline = z.infer<typeof TimelineSchema>;
