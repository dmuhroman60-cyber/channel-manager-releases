import type { Timeline } from '@avp/core';
import { resolveStyle } from '@avp/core';

const MOTION = { intensity: 0.08, easing: 'ease_out' } as const;
const TREATMENT = { grain: 0, vignette: 0, shake: 0, speed: 1 } as const;

/**
 * Shown in Remotion Studio when no real timeline has been passed in. It exercises
 * the segment layer and one graphic, so the Studio preview reflects what the
 * pipeline actually produces rather than a single static card.
 */
export const SAMPLE_TIMELINE: Timeline = {
  version: 1,
  id: 'sample',
  title: 'Sample timeline',
  width: 1920,
  height: 1080,
  fps: 30,
  durationInFrames: 240,
  background: '#000000',
  style: resolveStyle('historical'),
  scenes: [
    {
      id: 'scene_001',
      sourceSceneId: 'scene_001',
      startFrame: 0,
      durationInFrames: 240,
      visual: { kind: 'text_card', fit: 'cover', text: 'Sample' },
      animation: { type: 'push_in', ...MOTION },
      transitionIn: { type: 'none', durationInFrames: 0 },
      overlays: [],
      narration: 'Run the pipeline to preview a real timeline.',
      segments: [
        {
          id: 'scene_001_s01',
          startFrame: 0,
          durationInFrames: 90,
          visual: { kind: 'text_card', fit: 'cover' },
          layout: 'blur_background',
          motion: { type: 'push_in', ...MOTION },
          graphic: {
            type: 'title_card',
            title: 'Run the pipeline to see a real timeline',
            kicker: 'sample',
          },
          treatment: TREATMENT,
          transitionIn: { type: 'none', durationInFrames: 0 },
        },
        {
          id: 'scene_001_s02',
          startFrame: 90,
          durationInFrames: 75,
          visual: { kind: 'text_card', fit: 'cover', palette: ['#3a2a18', '#b98b44'] },
          layout: 'full',
          motion: { type: 'punch_in', intensity: 0.16, easing: 'spring' },
          treatment: TREATMENT,
          transitionIn: { type: 'none', durationInFrames: 0 },
        },
        {
          id: 'scene_001_s03',
          startFrame: 165,
          durationInFrames: 75,
          visual: { kind: 'text_card', fit: 'cover', palette: ['#1f2b33', '#3a6073'] },
          layout: 'blur_background',
          motion: { type: 'drift', intensity: 0.04, easing: 'ease_in_out' },
          graphic: { type: 'statistic', value: '400', label: 'acres' },
          treatment: TREATMENT,
          transitionIn: { type: 'crossfade', durationInFrames: 12 },
        },
      ],
    },
  ],
  audio: [],
};
