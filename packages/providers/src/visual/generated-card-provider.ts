import type { ResolvedVisual, VisualProvider, VisualRequest } from '@avp/core';

/** Deterministic, pleasant-enough gradients so repeated runs look identical. */
const PALETTES: Array<[string, string]> = [
  ['#0f2027', '#2c5364'],
  ['#232526', '#414345'],
  ['#42275a', '#734b6d'],
  ['#1f4037', '#99f2c8'],
  ['#603813', '#b29f94'],
  ['#16222a', '#3a6073'],
  ['#4b1248', '#f0c27b'],
];

/**
 * Last-resort provider: renders the scene as a typographic card instead of
 * failing. Registered last, so it only fires when no real footage matched.
 */
export class GeneratedCardVisualProvider implements VisualProvider {
  readonly name = 'generated-card';

  supports(): boolean {
    return true;
  }

  async find(request: VisualRequest): Promise<ResolvedVisual | null> {
    const text = request.text ?? request.query;
    return {
      kind: 'text_card',
      text,
      palette: PALETTES[hash(text) % PALETTES.length]!,
      credit: 'generated',
    };
  }
}

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}
