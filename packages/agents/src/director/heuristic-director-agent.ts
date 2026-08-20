import type {
  EditorialStyleId,
  Graphic,
  MotionType,
  PlannedScene,
  PlannedSegment,
  ScenePlan,
} from '@avp/core';
import { estimateSpeechDuration, keywords, resolveStyle, splitSentences } from '@avp/core';
import type { DirectorAgent, DirectorInput } from './types.js';
import { chooseGraphic, collectYears, detectAllGraphics, pickEmphasis } from './editorial.js';

const MIN_SCENE_SEC = 3.5;
const MAX_SCENE_SEC = 8;
const MIN_SHOT_SEC = 2.2;
const GRAPHIC_SEC = 2.4;
const TITLE_SEC = 2.6;

/** Cycled so consecutive shots never repeat a move - the main anti-slideshow rule. */
const MOTION_CYCLE: MotionType[] = ['push_in', 'punch_in', 'pan_right', 'parallax', 'pull_out', 'pan_left'];

const CONTRAST_MARKERS = /\b(but|meanwhile|at the same time|instead|however|while)\b/i;

/**
 * Offline Director. It cannot reason about a script, but it can apply the same
 * editorial rules the LLM is asked to follow, deterministically: break every
 * scene into shots no longer than the style allows, and add a graphic only where
 * the sentence contains something a graphic can show.
 *
 * That makes the no-API-key path produce a video of the same *shape* as the LLM
 * path, which is what keeps the renderer honest during development.
 */
export class HeuristicDirectorAgent implements DirectorAgent {
  readonly name = 'director:heuristic';

  async plan(input: DirectorInput): Promise<ScenePlan> {
    const styleId: EditorialStyleId = input.style ?? 'historical';
    const style = resolveStyle(styleId);
    const groups = groupSentences(splitSentences(input.script));
    const title = input.title ?? deriveTitle(input.script);

    // Variety is managed across the whole video, not scene by scene: without a
    // memory the same detector wins every time and the video develops a tic.
    const usage = new Map<Graphic['type'], number>();
    let lastGraphicType: Graphic['type'] | null = null;
    let lastKineticScene = -99;

    const scenes: PlannedScene[] = groups.map((narration, index) => {
      const estimatedDuration = estimateSpeechDuration(narration);
      const terms = keywords(narration, 8);

      // One content graphic per scene at most, never the same type twice running.
      const emphasis = pickEmphasis(narration);
      const candidates = detectAllGraphics(narration);
      let cue = chooseGraphic(candidates, usage, lastGraphicType);

      // Nothing factual to show, but the line carries weight: put the words up.
      if (!cue && emphasis.length >= 3 && index - lastKineticScene >= 6 && index > 0) {
        cue = {
          graphic: { type: 'kinetic_text', text: shortestClause(narration), emphasis },
          reason: 'no factual graphic applies; the line carries the argument',
        };
        lastKineticScene = index;
      }

      const graphic = cue?.graphic ?? null;
      if (graphic) {
        usage.set(graphic.type, (usage.get(graphic.type) ?? 0) + 1);
        lastGraphicType = graphic.type;
      } else {
        lastGraphicType = null;
      }

      const scene: PlannedScene = {
        id: `scene_${String(index + 1).padStart(3, '0')}`,
        narration,
        estimatedDuration,
        visual: {
          type: index % 3 === 1 ? 'stock_image' : 'stock_video',
          query: terms.slice(0, 4).join(' ') || 'archival documentary footage',
        },
        animation: { type: 'push_in', intensity: 0.08, easing: 'ease_out' },
        transition: {
          type: index === 0 ? 'none' : style.defaultTransition,
          duration: index === 0 ? 0 : style.defaultTransitionSec,
        },
        overlays: [],
        emphasis,
        segments: buildSegments({
          sceneIndex: index,
          narration,
          estimatedDuration,
          maxShotSec: style.maxShotSec,
          graphic,
          title,
          years: collectYears(narration),
          altQuery: terms.slice(2, 6).join(' ') || terms.slice(0, 3).join(' '),
        }),
      };

      return scene;
    });

    return { version: 1, title, style: styleId, scenes };
  }
}

interface SegmentPlanInput {
  sceneIndex: number;
  narration: string;
  estimatedDuration: number;
  maxShotSec: number;
  graphic: Graphic | null;
  title: string;
  years: string[];
  altQuery: string;
}

/**
 * Breaks a scene into shots. The shot count comes from the style's maximum shot
 * length, so "the viewer sees a change every few seconds" is a property of the
 * timeline rather than something sprinkled on afterwards.
 */
export function buildSegments(input: SegmentPlanInput): PlannedSegment[] {
  const segments: PlannedSegment[] = [];
  let cursor = 0;

  const push = (segment: Omit<PlannedSegment, 'start'>): void => {
    segments.push({ ...segment, start: cursor });
    cursor += segment.duration;
  };

  // The opening scene earns a title card over its own footage.
  if (input.sceneIndex === 0) {
    push({
      duration: Math.min(TITLE_SEC, input.estimatedDuration * 0.45),
      motion: { type: 'push_in', intensity: 0.06, easing: 'ease_out' },
      layout: 'blur_background',
      graphic: {
        type: 'title_card',
        title: input.title,
        ...(input.years[0] ? { kicker: input.years[0] } : {}),
      },
      treatment: { vignette: 0.2 },
    });
  }

  const remaining = Math.max(0, input.estimatedDuration - cursor);
  const graphicDuration = input.graphic ? Math.min(GRAPHIC_SEC, remaining * 0.45) : 0;
  const footageBudget = remaining - graphicDuration;

  // Ceil, not round: rounding down leaves a shot longer than the style permits,
  // which is exactly the slideshow feel this is meant to remove.
  const shotCount = Math.max(1, Math.ceil(footageBudget / input.maxShotSec));
  const shotDuration = footageBudget / shotCount;

  // Too short to subdivide: one shot is better than two flashes.
  const shots = shotDuration >= MIN_SHOT_SEC ? shotCount : 1;
  const perShot = footageBudget / shots;

  // The graphic lands after the first shot, once the footage has established
  // context - never as the opening frame of a scene. With a single shot it falls
  // through to the tail below rather than opening the scene.
  const graphicAfter = 1;

  for (let shot = 0; shot < shots; shot++) {
    if (input.graphic && shot === graphicAfter) {
      pushGraphic(push, input, graphicDuration);
    }

    const motion = MOTION_CYCLE[(input.sceneIndex + shot) % MOTION_CYCLE.length]!;
    const usesAlternate = shot > 0 && shot % 2 === 1;
    const layout = pickLayout(input, shot);

    push({
      duration: perShot,
      // Odd shots cut to a different image; even shots stay on the establishing
      // visual, so the scene reads as coverage rather than a shuffle.
      ...(usesAlternate
        ? { visual: { type: 'stock_image', query: input.altQuery } }
        : {}),
      motion: {
        type: motion,
        intensity: motion === 'punch_in' ? 0.16 : 0.08,
        easing: motion === 'punch_in' ? 'spring' : 'ease_out',
      },
      layout,
      ...(layout !== 'full'
        ? { secondaryVisual: { type: 'stock_image' as const, query: input.altQuery } }
        : {}),
    });
  }

  if (input.graphic && graphicAfter >= shots) {
    pushGraphic(push, input, graphicDuration);
  }

  return segments;
}

function pushGraphic(
  push: (segment: Omit<PlannedSegment, 'start'>) => void,
  input: SegmentPlanInput,
  duration: number,
): void {
  const graphic = input.graphic!;

  // A comparison is two things, so it gets two frames to live in.
  const layout = graphic.type === 'comparison' ? 'split_screen' : 'blur_background';

  push({
    duration,
    motion: { type: 'drift', intensity: 0.04, easing: 'ease_in_out' },
    layout,
    ...(layout === 'split_screen'
      ? { secondaryVisual: { type: 'stock_image' as const, query: input.altQuery } }
      : {}),
    graphic,
    treatment: { vignette: 0.25 },
  });
}

/** Picture-in-picture is reserved for narration that actually contrasts two things. */
function pickLayout(input: SegmentPlanInput, shot: number): PlannedSegment['layout'] {
  if (shot > 0 && CONTRAST_MARKERS.test(input.narration)) return 'picture_in_picture';
  return 'full';
}

/** Packs consecutive sentences until a scene reaches a comfortable length. */
function groupSentences(sentences: string[]): string[] {
  const groups: string[] = [];
  let current: string[] = [];
  let currentSec = 0;

  for (const sentence of sentences) {
    const sec = estimateSpeechDuration(sentence);
    if (current.length > 0 && currentSec + sec > MAX_SCENE_SEC) {
      groups.push(current.join(' '));
      current = [];
      currentSec = 0;
    }
    current.push(sentence);
    currentSec += sec;
    if (currentSec >= MIN_SCENE_SEC) {
      groups.push(current.join(' '));
      current = [];
      currentSec = 0;
    }
  }

  if (current.length > 0) groups.push(current.join(' '));
  return groups.length > 0 ? groups : ['(empty script)'];
}

/** The most quotable fragment of a scene, for kinetic type. */
function shortestClause(narration: string): string {
  const clauses = narration.split(/[,;:.]\s*/).filter((part) => part.trim().length > 12);
  const shortest = clauses.sort((a, b) => a.length - b.length)[0] ?? narration;
  return shortest.trim().replace(/\s+/g, ' ').slice(0, 90);
}

/**
 * A stand-in title, cut on a word boundary rather than a character count - the
 * old version produced "...onto a grain th". The LLM Director writes a real
 * title, and `--title` overrides both.
 */
function deriveTitle(script: string): string {
  const [first] = splitSentences(script);
  if (!first) return 'Untitled';

  return first
    .split(/\s+/)
    .slice(0, 6)
    .join(' ')
    .replace(/[,;:.\-]+$/, '');
}
