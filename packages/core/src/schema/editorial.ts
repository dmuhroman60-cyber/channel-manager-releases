import { z } from 'zod';

/**
 * The editorial vocabulary: how a scene may be shot, laid out, decorated and cut.
 *
 * These types are shared by both documents. The ScenePlan uses them to express
 * intent ("punch in here"); the Timeline uses the same names once every value has
 * been resolved to frames. Keeping one vocabulary means the Director, the
 * compiler and the renderer cannot drift apart.
 */

/** Named looks the Director can choose between. */
export const EditorialStyleIdSchema = z.enum([
  'documentary',
  'cinematic',
  'energetic',
  'educational',
  'historical',
  'news',
  'minimal',
]);
export type EditorialStyleId = z.infer<typeof EditorialStyleIdSchema>;

/**
 * Camera moves. `slow_zoom_in` / `slow_zoom_out` are the phase-1 names, kept so
 * older plans and timelines still parse.
 */
export const MotionTypeSchema = z.enum([
  'none',
  'slow_zoom_in',
  'slow_zoom_out',
  'push_in',
  'pull_out',
  'punch_in',
  'pan_left',
  'pan_right',
  'pan_up',
  'pan_down',
  'parallax',
  'drift',
  'reframe',
]);
export type MotionType = z.infer<typeof MotionTypeSchema>;

export const EasingNameSchema = z.enum(['linear', 'ease_out', 'ease_in_out', 'spring']);
export type EasingName = z.infer<typeof EasingNameSchema>;

export const MotionSchema = z.object({
  type: MotionTypeSchema.default('push_in'),
  /** 0 = locked off, 1 = extreme. Documentary pacing lives around 0.05-0.15. */
  intensity: z.number().min(0).max(1).default(0.08),
  easing: EasingNameSchema.default('ease_out'),
});
export type Motion = z.infer<typeof MotionSchema>;

/** How many visuals share the frame, and how. */
export const LayoutTypeSchema = z.enum([
  'full',
  'split_screen',
  'picture_in_picture',
  'blur_background',
]);
export type LayoutType = z.infer<typeof LayoutTypeSchema>;

export const TransitionTypeSchema = z.enum([
  'none',
  'crossfade',
  'fade_to_black',
  'dip_to_white',
  'wipe_left',
  'wipe_right',
  'slide_left',
  'whip_pan',
]);
export type TransitionType = z.infer<typeof TransitionTypeSchema>;

/**
 * Post treatment. Every value defaults to off: an effect has to be asked for,
 * which is what stops the output drifting into busywork.
 */
export const TreatmentSchema = z.object({
  /** Film grain opacity, 0-1. */
  grain: z.number().min(0).max(1).default(0),
  /** Vignette strength, 0-1. */
  vignette: z.number().min(0).max(1).default(0),
  /** Handheld camera shake. Use only where the narration earns it. */
  shake: z.number().min(0).max(1).default(0),
  /** Playback rate for video clips. 0.5 = half speed. */
  speed: z.number().min(0.25).max(4).default(1),
});
export type Treatment = z.infer<typeof TreatmentSchema>;

const StatValueSchema = z.object({
  value: z.string().min(1),
  label: z.string().min(1),
});

/**
 * Motion graphics, as a discriminated union. Each variant exists because a
 * specific kind of sentence calls for it - a number, a name, a place, a
 * comparison - not because it looked good in a demo.
 */
export const GraphicSchema = z.discriminatedUnion('type', [
  /** "In 1952, more than 70% of American farms..." */
  z.object({
    type: z.literal('statistic'),
    value: z.string().min(1),
    label: z.string().min(1),
    sublabel: z.string().optional(),
  }),
  /** "The machine replaced three workers." */
  z.object({
    type: z.literal('comparison'),
    left: StatValueSchema,
    right: StatValueSchema,
    caption: z.string().optional(),
  }),
  /** A person is introduced. */
  z.object({
    type: z.literal('lower_third'),
    title: z.string().min(1),
    subtitle: z.string().optional(),
  }),
  /** Opening card. */
  z.object({
    type: z.literal('title_card'),
    title: z.string().min(1),
    subtitle: z.string().optional(),
    kicker: z.string().optional(),
  }),
  /** A new chapter of the argument begins. */
  z.object({
    type: z.literal('section_card'),
    title: z.string().min(1),
    index: z.number().int().positive().optional(),
  }),
  /** Points at something on screen. */
  z.object({
    type: z.literal('callout'),
    text: z.string().min(1),
    shape: z.enum(['box', 'circle', 'arrow']).default('circle'),
    xPercent: z.number().min(0).max(100).default(50),
    yPercent: z.number().min(0).max(100).default(50),
  }),
  /** A key phrase, animated word by word. */
  z.object({
    type: z.literal('kinetic_text'),
    text: z.string().min(1),
    emphasis: z.array(z.string()).default([]),
  }),
  /** A proportion worth seeing rather than hearing. */
  z.object({
    type: z.literal('progress_bar'),
    label: z.string().min(1),
    value: z.number().min(0).max(1),
    caption: z.string().optional(),
  }),
  /** A sequence of dated events. */
  z.object({
    type: z.literal('timeline'),
    events: z
      .array(z.object({ label: z.string().min(1), caption: z.string().optional() }))
      .min(2),
    activeIndex: z.number().int().min(0).default(0),
  }),
  /** Where this is happening. */
  z.object({
    type: z.literal('location'),
    place: z.string().min(1),
    region: z.string().optional(),
    xPercent: z.number().min(0).max(100).default(50),
    yPercent: z.number().min(0).max(100).default(45),
  }),
]);
export type Graphic = z.infer<typeof GraphicSchema>;
export type GraphicType = Graphic['type'];

/** The resolved look, written into the Timeline so a render needs no presets. */
export const ResolvedStyleSchema = z.object({
  id: EditorialStyleIdSchema,
  palette: z.object({
    ink: z.string(),
    paper: z.string(),
    accent: z.string(),
    accentSoft: z.string(),
    scrim: z.string(),
  }),
  fonts: z.object({
    display: z.string(),
    body: z.string(),
  }),
  /** Multiplies every motion intensity, so one knob calms or energises a video. */
  motionScale: z.number().positive(),
  grain: z.number().min(0).max(1),
  vignette: z.number().min(0).max(1),
  defaultTransition: TransitionTypeSchema,
  defaultTransitionSec: z.number().min(0),
  /** Upper bound on how long one uninterrupted shot should hold. */
  maxShotSec: z.number().positive(),
  uppercaseTitles: z.boolean(),
});
export type ResolvedStyle = z.infer<typeof ResolvedStyleSchema>;
