import type { AnimationType, PlannedScene, ScenePlan } from '@avp/core';
import { estimateSpeechDuration, keywords, splitSentences } from '@avp/core';
import type { DirectorAgent, DirectorInput } from './types.js';

const MIN_SCENE_SEC = 3.5;
const MAX_SCENE_SEC = 8;

const ANIMATION_CYCLE: AnimationType[] = [
  'slow_zoom_in',
  'pan_right',
  'slow_zoom_out',
  'pan_left',
];

/**
 * Offline Director: groups sentences into scenes and derives search queries from
 * their keywords. Not creative, but deterministic and free - it lets the render
 * pipeline be developed and tested without an LLM in the loop.
 */
export class HeuristicDirectorAgent implements DirectorAgent {
  readonly name = 'director:heuristic';

  async plan(input: DirectorInput): Promise<ScenePlan> {
    const groups = groupSentences(splitSentences(input.script));

    const scenes: PlannedScene[] = groups.map((narration, index) => ({
      id: `scene_${String(index + 1).padStart(3, '0')}`,
      narration,
      estimatedDuration: estimateSpeechDuration(narration),
      visual: {
        type: index % 3 === 1 ? 'stock_image' : 'stock_video',
        query: keywords(narration, 4).join(' ') || 'abstract background',
      },
      animation: {
        type: ANIMATION_CYCLE[index % ANIMATION_CYCLE.length]!,
        intensity: 0.08,
      },
      transition: {
        type: index === 0 ? 'none' : 'crossfade',
        duration: index === 0 ? 0 : 0.5,
      },
      overlays: [],
    }));

    return {
      version: 1,
      title: input.title ?? deriveTitle(input.script),
      scenes,
    };
  }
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

function deriveTitle(script: string): string {
  const [first] = splitSentences(script);
  return (first ?? 'Untitled').slice(0, 70);
}
