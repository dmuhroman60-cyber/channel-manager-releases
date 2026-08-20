import { z } from 'zod';

/**
 * The ScenePlan is the *creative* document. It is what the Director Agent (an LLM)
 * produces and what a future Editor Agent will patch in response to natural-language
 * commands. It is deliberately human-scale: durations are in seconds, visuals are
 * described as *search queries* rather than resolved files.
 *
 * It is never rendered directly - `@avp/timeline` compiles it into a Timeline first.
 */

export const VisualTypeSchema = z.enum([
  'stock_video',
  'stock_image',
  'ai_image',
  'motion_graphic',
  'text_card',
]);
export type VisualType = z.infer<typeof VisualTypeSchema>;

export const VisualRequestSchema = z.object({
  type: VisualTypeSchema,
  /** Search query for stock providers, e.g. "1950s American farm". */
  query: z.string().min(1),
  /** Generation prompt, used when type is `ai_image`. */
  prompt: z.string().optional(),
  /** Literal text, used when type is `text_card` or `motion_graphic`. */
  text: z.string().optional(),
});
export type VisualRequest = z.infer<typeof VisualRequestSchema>;

export const AnimationTypeSchema = z.enum([
  'none',
  'slow_zoom_in',
  'slow_zoom_out',
  'pan_left',
  'pan_right',
  'pan_up',
  'pan_down',
]);
export type AnimationType = z.infer<typeof AnimationTypeSchema>;

export const AnimationSchema = z.object({
  type: AnimationTypeSchema.default('slow_zoom_in'),
  /** 0 = still, 1 = extreme. Sensible range for documentary pacing is 0.05-0.15. */
  intensity: z.number().min(0).max(1).default(0.08),
});
export type Animation = z.infer<typeof AnimationSchema>;

export const TransitionTypeSchema = z.enum(['none', 'crossfade', 'fade_to_black']);
export type TransitionType = z.infer<typeof TransitionTypeSchema>;

export const TransitionSchema = z.object({
  type: TransitionTypeSchema.default('crossfade'),
  /** Seconds. Applied at the *start* of the scene it belongs to. */
  duration: z.number().min(0).max(2).default(0.5),
});
export type Transition = z.infer<typeof TransitionSchema>;

export const OverlaySchema = z.object({
  type: z.enum(['title', 'lower_third', 'caption']).default('lower_third'),
  text: z.string().min(1),
  /** Seconds, relative to the start of the scene. */
  start: z.number().min(0).default(0),
  duration: z.number().min(0.2).default(3),
});
export type Overlay = z.infer<typeof OverlaySchema>;

export const PlannedSceneSchema = z.object({
  id: z.string().min(1),
  /** The words the voice-over reads during this scene. */
  narration: z.string().min(1),
  /** The LLM's guess. The real duration comes from the synthesized audio. */
  estimatedDuration: z.number().positive().optional(),
  visual: VisualRequestSchema,
  animation: AnimationSchema.default({}),
  transition: TransitionSchema.default({}),
  overlays: z.array(OverlaySchema).default([]),
});
export type PlannedScene = z.infer<typeof PlannedSceneSchema>;

export const ScenePlanSchema = z.object({
  version: z.literal(1).default(1),
  title: z.string().min(1).default('Untitled'),
  scenes: z.array(PlannedSceneSchema).min(1),
});
export type ScenePlan = z.infer<typeof ScenePlanSchema>;
