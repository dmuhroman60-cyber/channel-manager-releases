import type { SubtitleCue, WordTiming } from '@avp/core';
import { estimateWordTimings, secondsToFrames } from '@avp/core';

export interface SubtitleOptions {
  /** Roughly one readable line. Broadcast practice is 37-42. */
  maxCharsPerCue?: number;
  /** A cue is never held longer than this, even for a slow speaker. */
  maxDurationSec?: number;
  /** Short cues are extended up to this, without overlapping the next one. */
  minDurationSec?: number;
}

const DEFAULTS = {
  maxCharsPerCue: 42,
  maxDurationSec: 5,
  minDurationSec: 1,
} as const;

export interface SceneNarration {
  sceneId: string;
  text: string;
  /** Absolute start of the scene, in seconds. */
  startSec: number;
  /** Measured length of the narration audio. */
  durationSec: number;
  wordTimings?: WordTiming[];
}

/**
 * Turns narration into subtitle cues anchored to the real audio.
 *
 * When the TTS provider reported word alignment the cues sit on actual spoken
 * timings; otherwise the measured clip duration is divided across the words. The
 * cue *boundaries* are therefore always real even when the split inside a clip
 * is an estimate.
 */
export function buildSubtitleCues(
  scenes: SceneNarration[],
  fps: number,
  options: SubtitleOptions = {},
): SubtitleCue[] {
  const settings = { ...DEFAULTS, ...options };
  const cues: SubtitleCue[] = [];

  for (const scene of scenes) {
    const words =
      scene.wordTimings && scene.wordTimings.length > 0
        ? scene.wordTimings
        : estimateWordTimings(scene.text, scene.durationSec);

    for (const group of groupWords(words, settings)) {
      const startSec = scene.startSec + group.startSec;
      const endSec = scene.startSec + Math.min(group.endSec, scene.durationSec);
      const startFrame = Math.round(startSec * fps);
      const durationInFrames = Math.max(1, Math.round((endSec - startSec) * fps));

      cues.push({
        text: group.words.map((word) => word.word).join(' '),
        startFrame,
        durationInFrames,
        sceneId: scene.sceneId,
      });
    }
  }

  return extendShortCues(cues, secondsToFrames(settings.minDurationSec, fps));
}

interface WordGroup {
  words: WordTiming[];
  startSec: number;
  endSec: number;
}

/** Breaks a word stream into cues at length, duration and sentence boundaries. */
function groupWords(
  words: WordTiming[],
  settings: Required<SubtitleOptions>,
): WordGroup[] {
  const groups: WordGroup[] = [];
  let current: WordTiming[] = [];

  const flush = (): void => {
    if (current.length === 0) return;
    groups.push({
      words: current,
      startSec: current[0]!.startSec,
      endSec: current[current.length - 1]!.endSec,
    });
    current = [];
  };

  for (const word of words) {
    const charsIfAdded = current.reduce((n, w) => n + w.word.length + 1, 0) + word.word.length;
    const secondsIfAdded = current.length > 0 ? word.endSec - current[0]!.startSec : 0;

    if (
      current.length > 0 &&
      (charsIfAdded > settings.maxCharsPerCue || secondsIfAdded > settings.maxDurationSec)
    ) {
      flush();
    }

    current.push(word);

    // A sentence end is the most natural place to cut, but only once the cue has
    // enough on it to be worth showing.
    const endsSentence = /[.!?][")']?$/.test(word.word);
    const charsSoFar = current.reduce((n, w) => n + w.word.length + 1, 0) - 1;
    if (endsSentence && charsSoFar >= settings.maxCharsPerCue / 2) flush();
  }

  flush();
  return groups;
}

/**
 * Stretches cues that would flash by, but never past the next cue's start - a
 * subtitle track must not overlap itself.
 */
function extendShortCues(cues: SubtitleCue[], minFrames: number): SubtitleCue[] {
  return cues.map((cue, index) => {
    if (cue.durationInFrames >= minFrames) return cue;

    const next = cues[index + 1];
    const available = next ? next.startFrame - cue.startFrame : minFrames;
    return { ...cue, durationInFrames: Math.max(1, Math.min(minFrames, available)) };
  });
}
