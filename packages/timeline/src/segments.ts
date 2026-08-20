import type {
  Motion,
  PlannedScene,
  PlannedSegment,
  ResolvedStyle,
  TimelineSegment,
  TimelineTransition,
  TimelineVisual,
  Treatment,
} from '@avp/core';
import { MotionSchema, TreatmentSchema, secondsToFrames } from '@avp/core';

/** Below this a shot reads as a glitch rather than a cut. */
const MIN_SEGMENT_SEC = 0.4;

export interface SegmentCompileInput {
  scene: PlannedScene;
  sceneStartFrame: number;
  sceneDurationInFrames: number;
  fps: number;
  style: ResolvedStyle;
  /** The scene's base visual, used by any segment that names no visual of its own. */
  baseVisual: TimelineVisual;
  /** Resolved visuals for segments that do, keyed by segment index. */
  segmentVisuals: Map<number, TimelineVisual>;
  secondaryVisuals: Map<number, TimelineVisual>;
  /** The cut into the scene; segment 0 inherits it. */
  sceneTransition: TimelineTransition;
}

/**
 * Turns a scene's editorial breakdown into deterministic shots.
 *
 * The Director writes segment times against its *estimate* of the narration
 * length. The real length only exists once the audio has been synthesized, so
 * every segment is rescaled onto the measured duration and then forced to be
 * contiguous, gap-free and exactly as long as the scene. Intent comes from the
 * plan; arithmetic happens here.
 */
export function compileSceneSegments(input: SegmentCompileInput): TimelineSegment[] {
  const { scene, fps, sceneDurationInFrames, sceneStartFrame } = input;

  const planned = [...scene.segments].sort((a, b) => a.start - b.start);

  if (planned.length === 0) {
    // A scene with no breakdown is one uninterrupted shot - phase-1 behaviour.
    return [
      {
        id: `${scene.id}_s01`,
        startFrame: sceneStartFrame,
        durationInFrames: sceneDurationInFrames,
        visual: input.baseVisual,
        layout: 'full',
        motion: scaleMotion(scene.animation, input.style),
        treatment: TreatmentSchema.parse({}),
        transitionIn: input.sceneTransition,
      },
    ];
  }

  const layout = layOut(planned, sceneDurationInFrames, fps, scene.estimatedDuration);

  return layout.map(({ segment, index, startFrame, durationInFrames }, position) => ({
    id: `${scene.id}_s${String(position + 1).padStart(2, '0')}`,
    startFrame: sceneStartFrame + startFrame,
    durationInFrames,
    visual: input.segmentVisuals.get(index) ?? input.baseVisual,
    ...(input.secondaryVisuals.has(index)
      ? { secondaryVisual: input.secondaryVisuals.get(index)! }
      : {}),
    layout: segment.layout,
    motion: scaleMotion(segment.motion, input.style),
    ...(segment.graphic ? { graphic: segment.graphic } : {}),
    treatment: resolveTreatment(segment.treatment),
    transitionIn:
      position === 0
        ? input.sceneTransition
        : {
            // A cut inside a scene is a cut unless the plan says otherwise: a
            // punch-in that dissolves reads as a mistake.
            type: segment.transition?.type ?? 'none',
            durationInFrames: segment.transition
              ? secondsToFrames(segment.transition.duration, fps)
              : 0,
          },
  }));
}

interface LaidOutSegment {
  segment: PlannedSegment;
  index: number;
  startFrame: number;
  durationInFrames: number;
}

/**
 * Rescales planned times onto the real scene length, then walks them end to end.
 * Gaps and overlaps in the plan are absorbed rather than rejected - an LLM will
 * produce both, and neither should fail a render.
 */
function layOut(
  planned: PlannedSegment[],
  sceneDurationInFrames: number,
  fps: number,
  estimatedDuration: number | undefined,
): LaidOutSegment[] {
  const plannedEnd = Math.max(...planned.map((segment) => segment.start + segment.duration));
  const reference = estimatedDuration && estimatedDuration > 0 ? estimatedDuration : plannedEnd;
  const scale = reference > 0 ? sceneDurationInFrames / fps / reference : 1;

  const minFrames = Math.max(1, secondsToFrames(MIN_SEGMENT_SEC, fps));
  const out: LaidOutSegment[] = [];
  let cursor = 0;

  for (const [index, segment] of planned.entries()) {
    const remaining = sceneDurationInFrames - cursor;
    // Everything that no longer fits is dropped rather than squeezed into a flash.
    if (remaining < minFrames) break;

    const wanted = Math.round(segment.duration * scale * fps);
    const durationInFrames = Math.max(minFrames, Math.min(wanted, remaining));

    out.push({ segment, index, startFrame: cursor, durationInFrames });
    cursor += durationInFrames;
  }

  if (out.length === 0) return out;

  // The last shot absorbs any rounding remainder so the scene is exactly filled.
  const last = out[out.length - 1]!;
  last.durationInFrames += sceneDurationInFrames - cursor;

  return out;
}

/** One knob on the style calms or energises every camera move in the video. */
function scaleMotion(motion: Motion, style: ResolvedStyle): Motion {
  return MotionSchema.parse({
    ...motion,
    intensity: Math.min(1, motion.intensity * style.motionScale),
  });
}

function resolveTreatment(partial: Partial<Treatment> | undefined): Treatment {
  return TreatmentSchema.parse(partial ?? {});
}
