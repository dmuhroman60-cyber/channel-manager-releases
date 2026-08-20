import { z } from 'zod';
import {
  GraphicSchema,
  LayoutTypeSchema,
  MotionSchema,
  ResolvedStyleSchema,
  TransitionTypeSchema,
  TreatmentSchema,
} from './editorial.js';

/** Kept as an alias so existing imports of `AnimationSchema` still work. */
const AnimationSchema = MotionSchema;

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
  /** Length of the source clip. When shorter than the scene, the video loops. */
  sourceDurationSec: z.number().positive().optional(),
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

export const TimelineTransitionSchema = z.object({
  type: TransitionTypeSchema,
  durationInFrames: z.number().int().min(0),
});
export type TimelineTransition = z.infer<typeof TimelineTransitionSchema>;

/**
 * One shot: a resolved visual, a camera move, a layout and optionally a graphic,
 * pinned to absolute frames.
 *
 * This is where "one scene equals one visual" stops being true. A ten-second
 * narration scene can hold five segments, and the renderer simply draws them in
 * order - it makes no decisions of its own.
 */
export const TimelineSegmentSchema = z.object({
  id: z.string(),
  /** Absolute, in frames, from the start of the composition. */
  startFrame: z.number().int().min(0),
  durationInFrames: z.number().int().positive(),
  visual: TimelineVisualSchema,
  secondaryVisual: TimelineVisualSchema.optional(),
  layout: LayoutTypeSchema.default('full'),
  motion: MotionSchema,
  graphic: GraphicSchema.optional(),
  treatment: TreatmentSchema,
  /** Cut into this segment. Segment 0 inherits the scene's transition. */
  transitionIn: TimelineTransitionSchema,
});
export type TimelineSegment = z.infer<typeof TimelineSegmentSchema>;

export const TimelineSceneSchema = z.object({
  id: z.string(),
  /** Back-reference into the ScenePlan, so edits can round-trip. */
  sourceSceneId: z.string(),
  startFrame: z.number().int().min(0),
  durationInFrames: z.number().int().positive(),
  visual: TimelineVisualSchema,
  animation: AnimationSchema,
  transitionIn: TimelineTransitionSchema,
  /**
   * The scene's shots. Always at least one after compilation; a phase-1 timeline
   * with no segments still parses and renders from `visual` + `animation`.
   */
  segments: z.array(TimelineSegmentSchema).default([]),
  overlays: z.array(TimelineOverlaySchema).default([]),
  /** Kept for debugging and for future subtitle generation. */
  narration: z.string().default(''),
});
export type TimelineScene = z.infer<typeof TimelineSceneSchema>;


/**
 * Subtitle styling lives in the timeline rather than in the React components, so
 * restyling is a data change - and later a per-video or per-channel preset -
 * instead of a code change. Sizes are percentages of the composition height so
 * they hold at any resolution.
 */
export const SubtitleStyleSchema = z.object({
  fontFamily: z.string().default('Inter, Helvetica, Arial, sans-serif'),
  /** Percent of composition height. 4.6% is ~50px at 1080p. */
  fontSizePercent: z.number().positive().default(4.6),
  fontWeight: z.number().int().default(700),
  color: z.string().default('#ffffff'),
  backgroundColor: z.string().default('rgba(0, 0, 0, 0.62)'),
  outlineColor: z.string().default('rgba(0, 0, 0, 0.9)'),
  position: z.enum(['bottom', 'center', 'top']).default('bottom'),
  /** Distance from the nearest edge, percent of composition height. */
  safeAreaPercent: z.number().min(0).default(8),
  maxWidthPercent: z.number().min(10).max(100).default(78),
  paddingPercent: z.number().min(0).default(1.1),
  borderRadiusPx: z.number().min(0).default(10),
  lineHeight: z.number().positive().default(1.25),
  uppercase: z.boolean().default(false),
  /** Frames spent fading a cue in and out. 0 disables the fade. */
  fadeFrames: z.number().int().min(0).default(3),
});
export type SubtitleStyle = z.infer<typeof SubtitleStyleSchema>;

export const SubtitleCueSchema = z.object({
  text: z.string().min(1),
  startFrame: z.number().int().min(0),
  durationInFrames: z.number().int().positive(),
  /** Which scene produced this cue, for debugging and future editing. */
  sceneId: z.string(),
});
export type SubtitleCue = z.infer<typeof SubtitleCueSchema>;

export const SubtitlesSchema = z.object({
  style: SubtitleStyleSchema.default({}),
  cues: z.array(SubtitleCueSchema).default([]),
});
export type Subtitles = z.infer<typeof SubtitlesSchema>;

/** Convenience for callers that want the defaults without parsing. */
export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = SubtitleStyleSchema.parse({});

/** One flat track list. Music and SFX slot in later with no schema change. */
export const AudioClipSchema = z.object({
  role: z.enum(['narration', 'music', 'sfx']),
  src: z.string(),
  startFrame: z.number().int().min(0),
  durationInFrames: z.number().int().positive(),
  volume: z.number().min(0).max(1).default(1),
  /**
   * Volume keyframes relative to the clip start, for ducking under a sound
   * effect or an emphasis beat. Empty means a constant `volume`.
   */
  volumeEnvelope: z
    .array(z.object({ frame: z.number().int().min(0), volume: z.number().min(0).max(1) }))
    .default([]),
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
  /** Optional, so timelines compiled before subtitles existed still parse. */
  subtitles: SubtitlesSchema.optional(),
  /** Resolved design tokens, so a render never needs the preset table. */
  style: ResolvedStyleSchema.optional(),
});
export type Timeline = z.infer<typeof TimelineSchema>;
