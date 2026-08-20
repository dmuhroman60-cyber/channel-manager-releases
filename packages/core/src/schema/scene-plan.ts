import { z } from 'zod';
import {
  EditorialStyleIdSchema,
  GraphicSchema,
  LayoutTypeSchema,
  MotionSchema,
  MotionTypeSchema,
  TransitionTypeSchema,
  TreatmentSchema,
} from './editorial.js';

export {
  MotionTypeSchema as AnimationTypeSchema,
  TransitionTypeSchema,
} from './editorial.js';
export type { MotionType as AnimationType, TransitionType } from './editorial.js';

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

/** The scene's base camera move. An alias of `Motion`, kept for compatibility. */
export const AnimationSchema = MotionSchema;
export type Animation = z.infer<typeof AnimationSchema>;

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

/**
 * One shot inside a scene.
 *
 * Times are seconds relative to the scene and are measured against the
 * Director's `estimatedDuration`. Because the real length only exists once the
 * narration has been synthesized, the compiler rescales every segment onto the
 * measured audio - the LLM supplies proportions, not truth.
 *
 * Omitting `visual` reuses the scene's base visual, which is how a punch-in on
 * the *same* footage is expressed.
 */
export const PlannedSegmentSchema = z.object({
  start: z.number().min(0),
  duration: z.number().positive(),
  visual: VisualRequestSchema.optional(),
  motion: MotionSchema.default({}),
  layout: LayoutTypeSchema.default('full'),
  /** Second visual for split screen / picture-in-picture / blurred backdrop. */
  secondaryVisual: VisualRequestSchema.optional(),
  graphic: GraphicSchema.optional(),
  treatment: TreatmentSchema.partial().optional(),
  transition: TransitionSchema.optional(),
});
export type PlannedSegment = z.infer<typeof PlannedSegmentSchema>;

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
  /**
   * The editorial breakdown. Empty means the scene is one uninterrupted shot,
   * which is exactly what phase-1 plans described.
   */
  segments: z.array(PlannedSegmentSchema).default([]),
  /** Phrases worth emphasising on screen. */
  emphasis: z.array(z.string()).default([]),
});
export type PlannedScene = z.infer<typeof PlannedSceneSchema>;

export const ScenePlanSchema = z.object({
  version: z.literal(1).default(1),
  title: z.string().min(1).default('Untitled'),
  /** Chosen by the Director; the compiler turns it into concrete design tokens. */
  style: EditorialStyleIdSchema.default('historical'),
  scenes: z.array(PlannedSceneSchema).min(1),
});
export type ScenePlan = z.infer<typeof ScenePlanSchema>;
