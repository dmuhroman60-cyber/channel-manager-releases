import type { LlmProvider, ScenePlan } from '@avp/core';
import { ScenePlanSchema } from '@avp/core';
import { buildDirectorUserPrompt, DIRECTOR_SYSTEM_PROMPT } from './prompt.js';
import type { DirectorAgent, DirectorInput } from './types.js';

export class LlmDirectorAgent implements DirectorAgent {
  readonly name = 'director:llm';

  constructor(private readonly llm: LlmProvider) {}

  async plan(input: DirectorInput): Promise<ScenePlan> {
    const plan = await this.llm.completeJson({
      system: DIRECTOR_SYSTEM_PROMPT,
      user: buildDirectorUserPrompt(input.script, input.targetDurationSec),
      schema: ScenePlanSchema,
      temperature: 0.4,
    });

    const withTitle = input.title ? { ...plan, title: input.title } : plan;
    return normalizeSceneIds(input.style ? { ...withTitle, style: input.style } : withTitle);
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
