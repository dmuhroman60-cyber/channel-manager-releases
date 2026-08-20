import type { LlmProvider, ScenePlan } from '@avp/core';
import { ScenePlanSchema } from '@avp/core';
import { measureNarrationFidelity } from './fidelity.js';
import { buildDirectorUserPrompt, DIRECTOR_SYSTEM_PROMPT } from './prompt.js';
import type { DirectorAgent, DirectorInput } from './types.js';

export interface LlmDirectorOptions {
  onWarn?: (message: string) => void;
  /** Below this share of the script surviving into the plan, warn loudly. */
  minNarrationCoverage?: number;
}

const DEFAULT_MIN_COVERAGE = 0.95;

export class LlmDirectorAgent implements DirectorAgent {
  readonly name = 'director:llm';

  private readonly onWarn: (message: string) => void;
  private readonly minCoverage: number;

  constructor(
    private readonly llm: LlmProvider,
    options: LlmDirectorOptions = {},
  ) {
    this.onWarn = options.onWarn ?? (() => {});
    this.minCoverage = options.minNarrationCoverage ?? DEFAULT_MIN_COVERAGE;
  }

  async plan(input: DirectorInput): Promise<ScenePlan> {
    const plan = await this.llm.completeJson({
      system: DIRECTOR_SYSTEM_PROMPT,
      user: buildDirectorUserPrompt(input.script, input.targetDurationSec),
      schema: ScenePlanSchema,
      temperature: 0.4,
    });

    const withTitle = input.title ? { ...plan, title: input.title } : plan;
    const normalised = normalizeSceneIds(
      input.style ? { ...withTitle, style: input.style } : withTitle,
    );

    this.checkNarration(input.script, normalised);
    return normalised;
  }

  /**
   * The plan's narration is what reaches text-to-speech and the subtitles, so a
   * Director that paraphrases changes what the video says. Nothing downstream
   * could detect that, which is why it is checked here.
   */
  private checkNarration(script: string, plan: ScenePlan): void {
    const fidelity = measureNarrationFidelity(script, plan);
    if (fidelity.coverage >= this.minCoverage) return;

    this.onWarn(
      `director: the plan reproduces only ${(fidelity.coverage * 100).toFixed(1)}% of the ` +
        `script (${fidelity.planWords} words vs ${fidelity.scriptWords}). ` +
        `Dropped: ${fidelity.missing.join(' ') || 'none'}. ` +
        `Invented: ${fidelity.invented.join(' ') || 'none'}. ` +
        'The narration, not the script, is what will be spoken.',
    );
  }
}

/** Guarantees stable, ordered ids no matter what the model chose to emit. */
function normalizeSceneIds(plan: ScenePlan): ScenePlan {
  return {
    ...plan,
    scenes: plan.scenes.map((scene, index) => ({
      ...scene,
      id: `scene_${String(index + 1).padStart(3, '0')}`,
    })),
  };
}
