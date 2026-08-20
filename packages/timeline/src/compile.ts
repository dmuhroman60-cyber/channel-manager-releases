import type {
  AudioClip,
  EditorialStyleId,
  ScenePlan,
  SubtitleStyle,
  Timeline,
  TimelineOverlay,
  TimelineScene,
  TimelineVisual,
  WordTiming,
} from '@avp/core';
import {
  SubtitleStyleSchema,
  TimelineSchema,
  resolveStyle,
  secondsToFrames,
} from '@avp/core';
import type { SceneNarration, SubtitleOptions } from './subtitles.js';
import { buildSubtitleCues } from './subtitles.js';
import { compileSceneSegments } from './segments.js';

export interface CompileInput {
  plan: ScenePlan;
  /** Measured narration durations, keyed by scene id. */
  narration: Array<{
    sceneId: string;
    src: string;
    durationSec: number;
    wordTimings?: WordTiming[];
  }>;
  /**
   * Resolved assets. An entry with no `segmentIndex` is the scene's base visual;
   * entries with one belong to that segment.
   */
  visuals: Array<{
    sceneId: string;
    visual: TimelineVisual;
    segmentIndex?: number;
    slot?: 'primary' | 'secondary';
  }>;
  options?: CompileOptions;
}

export interface CompileOptions {
  id?: string;
  fps?: number;
  width?: number;
  height?: number;
  background?: string;
  /** Breathing room appended after each narration clip, in seconds. */
  scenePaddingSec?: number;
  /** Overrides the style the Director chose. */
  style?: EditorialStyleId;
  /** Subtitles are on by default; styling is data, not code. */
  subtitles?: SubtitleOptions & {
    enabled?: boolean;
    style?: Partial<SubtitleStyle>;
  };
}

const DEFAULTS = {
  fps: 30,
  width: 1920,
  height: 1080,
  background: '#000000',
  scenePaddingSec: 0.35,
} as const;

/**
 * Compiles the creative ScenePlan into the render-ready Timeline.
 *
 * This is the one place where seconds become frames and where "a query" becomes
 * "a file". It is a pure function: same inputs, same MP4. Keeping it free of I/O
 * is what will let the Editor Agent re-run it after every natural-language edit.
 */
export function compileTimeline(input: CompileInput): Timeline {
  const options = { ...DEFAULTS, ...input.options };
  const { fps } = options;

  const style = resolveStyle(options.style ?? input.plan.style);

  const narrationBySceneId = new Map(input.narration.map((clip) => [clip.sceneId, clip]));
  const visualBySceneId = new Map(
    input.visuals
      .filter((entry) => entry.segmentIndex === undefined)
      .map((entry) => [entry.sceneId, entry.visual]),
  );

  const scenes: TimelineScene[] = [];
  const audio: AudioClip[] = [];
  const narrationForSubtitles: SceneNarration[] = [];
  let cursor = 0;

  for (const planned of input.plan.scenes) {
    const clip = narrationBySceneId.get(planned.id);
    const visual = visualBySceneId.get(planned.id);
    if (!clip) throw new Error(`Missing narration audio for ${planned.id}`);
    if (!visual) throw new Error(`Missing visual for ${planned.id}`);

    const durationInFrames = secondsToFrames(clip.durationSec + options.scenePaddingSec, fps);
    const startFrame = cursor;

    // A crossfade is drawn as a fade-in over the tail of the previous scene, so it
    // can never exceed what is available before or inside this scene.
    const transitionInFrames = Math.min(
      secondsToFrames(planned.transition.duration, fps),
      startFrame,
      durationInFrames,
    );

    const sceneTransition = {
      type: planned.transition.duration > 0 ? planned.transition.type : ('none' as const),
      durationInFrames: planned.transition.duration > 0 ? transitionInFrames : 0,
    };

    scenes.push({
      id: planned.id,
      sourceSceneId: planned.id,
      startFrame,
      durationInFrames,
      visual,
      animation: planned.animation,
      transitionIn: sceneTransition,
      segments: compileSceneSegments({
        scene: planned,
        sceneStartFrame: startFrame,
        sceneDurationInFrames: durationInFrames,
        fps,
        style,
        baseVisual: visual,
        segmentVisuals: collectSegmentVisuals(input.visuals, planned.id, 'primary'),
        secondaryVisuals: collectSegmentVisuals(input.visuals, planned.id, 'secondary'),
        sceneTransition,
      }),
      overlays: compileOverlays(planned.overlays, startFrame, durationInFrames, fps),
      narration: planned.narration,
    });

    audio.push({
      role: 'narration',
      src: clip.src,
      startFrame,
      durationInFrames: secondsToFrames(clip.durationSec, fps),
      volume: 1,
      volumeEnvelope: [],
    });

    narrationForSubtitles.push({
      sceneId: planned.id,
      text: planned.narration,
      startSec: startFrame / fps,
      durationSec: clip.durationSec,
      ...(clip.wordTimings?.length ? { wordTimings: clip.wordTimings } : {}),
    });

    cursor = startFrame + durationInFrames;
  }

  const subtitles = compileSubtitles(narrationForSubtitles, fps, options.subtitles, style);

  return TimelineSchema.parse({
    version: 1,
    id: options.id ?? `timeline_${Date.now()}`,
    title: input.plan.title,
    width: options.width,
    height: options.height,
    fps,
    durationInFrames: Math.max(1, cursor),
    background: options.background,
    scenes,
    audio,
    ...(subtitles ? { subtitles } : {}),
    style,
  } satisfies Partial<Timeline>);
}

function collectSegmentVisuals(
  visuals: CompileInput['visuals'],
  sceneId: string,
  slot: 'primary' | 'secondary',
): Map<number, TimelineVisual> {
  const map = new Map<number, TimelineVisual>();

  for (const entry of visuals) {
    if (entry.sceneId !== sceneId || entry.segmentIndex === undefined) continue;
    if ((entry.slot ?? 'primary') !== slot) continue;
    map.set(entry.segmentIndex, entry.visual);
  }

  return map;
}

function compileSubtitles(
  narration: SceneNarration[],
  fps: number,
  options: CompileOptions['subtitles'],
  editorial: ReturnType<typeof resolveStyle>,
): Timeline['subtitles'] {
  if (options?.enabled === false) return undefined;

  const { enabled: _enabled, style: override, ...cueOptions } = options ?? {};

  return {
    style: SubtitleStyleSchema.parse({
      // Subtitles inherit the video's look, and an explicit override still wins.
      fontFamily: editorial.fonts.body,
      color: editorial.palette.ink,
      backgroundColor: editorial.palette.scrim,
      ...override,
    } satisfies Partial<SubtitleStyle>),
    cues: buildSubtitleCues(narration, fps, cueOptions),
  };
}

function compileOverlays(
  overlays: ScenePlan['scenes'][number]['overlays'],
  sceneStartFrame: number,
  sceneDurationInFrames: number,
  fps: number,
): TimelineOverlay[] {
  return overlays.flatMap((overlay) => {
    const offset = Math.min(secondsToFrames(overlay.start, fps), sceneDurationInFrames - 1);
    const available = sceneDurationInFrames - offset;
    if (available <= 0) return [];

    return [
      {
        type: overlay.type,
        text: overlay.text,
        startFrame: sceneStartFrame + offset,
        durationInFrames: Math.min(secondsToFrames(overlay.duration, fps), available),
      },
    ];
  });
}
