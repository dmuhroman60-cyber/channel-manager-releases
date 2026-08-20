import type { ScenePlan } from '@avp/core';

export interface NarrationFidelity {
  /** Share of the script's words that survived into the plan, 0-1. */
  coverage: number;
  /** Script words the plan dropped, in order, capped for readability. */
  missing: string[];
  /** Words the plan introduced that the script never contained. */
  invented: string[];
  scriptWords: number;
  planWords: number;
}

const REPORT_LIMIT = 12;

/**
 * Checks that the Director reproduced the script rather than rewriting it.
 *
 * This matters more than it looks. The narration in the plan is what gets sent
 * to text-to-speech and what becomes the subtitles, so a Director that
 * paraphrases silently changes what the video says - and nothing downstream
 * would ever notice.
 */
export function measureNarrationFidelity(script: string, plan: ScenePlan): NarrationFidelity {
  const scriptWords = normalise(script);
  const planWords = normalise(plan.scenes.map((scene) => scene.narration).join(' '));

  const remaining = new Map<string, number>();
  for (const word of planWords) remaining.set(word, (remaining.get(word) ?? 0) + 1);

  const missing: string[] = [];
  let matched = 0;

  for (const word of scriptWords) {
    const count = remaining.get(word) ?? 0;
    if (count > 0) {
      remaining.set(word, count - 1);
      matched++;
    } else {
      missing.push(word);
    }
  }

  // Whatever is left over was never in the script.
  const invented: string[] = [];
  for (const [word, count] of remaining) {
    for (let i = 0; i < count; i++) invented.push(word);
  }

  return {
    coverage: scriptWords.length === 0 ? 1 : matched / scriptWords.length,
    missing: missing.slice(0, REPORT_LIMIT),
    invented: invented.slice(0, REPORT_LIMIT),
    scriptWords: scriptWords.length,
    planWords: planWords.length,
  };
}

function normalise(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}
