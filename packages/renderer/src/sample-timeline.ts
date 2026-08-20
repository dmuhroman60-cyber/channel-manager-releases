import type { Timeline } from '@avp/core';

/** Shown in Remotion Studio when no real timeline has been passed in. */
export const SAMPLE_TIMELINE: Timeline = {
  version: 1,
  id: 'sample',
  title: 'Sample timeline',
  width: 1920,
  height: 1080,
  fps: 30,
  durationInFrames: 180,
  background: '#000000',
  scenes: [
    {
      id: 'scene_001',
      sourceSceneId: 'scene_001',
      startFrame: 0,
      durationInFrames: 90,
      visual: { kind: 'text_card', fit: 'cover', text: 'Run the pipeline to see a real timeline' },
      animation: { type: 'slow_zoom_in', intensity: 0.08 },
      transitionIn: { type: 'none', durationInFrames: 0 },
      overlays: [],
      narration: '',
    },
    {
      id: 'scene_002',
      sourceSceneId: 'scene_002',
      startFrame: 90,
      durationInFrames: 90,
      visual: {
        kind: 'text_card',
        fit: 'cover',
        text: 'npm run generate -- --script examples/script.txt',
        palette: ['#42275a', '#734b6d'],
      },
      animation: { type: 'pan_right', intensity: 0.1 },
      transitionIn: { type: 'crossfade', durationInFrames: 15 },
      overlays: [],
      narration: '',
    },
  ],
  audio: [],
};
