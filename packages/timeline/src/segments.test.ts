import assert from 'node:assert/strict';
import test from 'node:test';
import type { PlannedScene, TimelineVisual } from '@avp/core';
import { resolveStyle } from '@avp/core';
import { compileSceneSegments } from './segments.js';

const FPS = 30;
const STYLE = resolveStyle('historical');

const BASE_VISUAL: TimelineVisual = { kind: 'video', src: 'visuals/a.mp4', fit: 'cover' };
const ALT_VISUAL: TimelineVisual = { kind: 'image', src: 'visuals/b.png', fit: 'cover' };

function scene(overrides: Partial<PlannedScene> = {}): PlannedScene {
  return {
    id: 'scene_001',
    narration: 'Some narration.',
    estimatedDuration: 10,
    visual: { type: 'stock_video', query: 'farm' },
    animation: { type: 'push_in', intensity: 0.08, easing: 'ease_out' },
    transition: { type: 'none', duration: 0 },
    overlays: [],
    emphasis: [],
    segments: [],
    ...overrides,
  };
}

function compile(sceneInput: PlannedScene, sceneDurationInFrames: number, startFrame = 0) {
  return compileSceneSegments({
    scene: sceneInput,
    sceneStartFrame: startFrame,
    sceneDurationInFrames,
    fps: FPS,
    style: STYLE,
    baseVisual: BASE_VISUAL,
    segmentVisuals: new Map([[1, ALT_VISUAL]]),
    secondaryVisuals: new Map(),
    sceneTransition: { type: 'crossfade', durationInFrames: 15 },
  });
}

test('a scene with no breakdown compiles to one shot', () => {
  const segments = compile(scene(), 300);

  assert.equal(segments.length, 1);
  assert.equal(segments[0]?.startFrame, 0);
  assert.equal(segments[0]?.durationInFrames, 300);
  assert.equal(segments[0]?.visual.src, 'visuals/a.mp4');
  assert.equal(segments[0]?.transitionIn.type, 'crossfade');
});

test('planned segments are rescaled onto the measured audio length', () => {
  // Planned against a 10s estimate; the real narration came out at 12s.
  const segments = compile(
    scene({
      segments: [
        { start: 0, duration: 4, motion: MOTION, layout: 'full' },
        { start: 4, duration: 6, motion: MOTION, layout: 'full' },
      ],
    }),
    360,
  );

  assert.equal(segments.length, 2);
  assert.equal(segments[0]?.durationInFrames, 144); // 4s * 1.2
  assert.equal(segments[1]?.durationInFrames, 216); // 6s * 1.2
});

test('segments are contiguous, gap-free and exactly fill the scene', () => {
  const segments = compile(
    scene({
      // Deliberately broken: a gap, then an overlap.
      segments: [
        { start: 0, duration: 3, motion: MOTION, layout: 'full' },
        { start: 5, duration: 3, motion: MOTION, layout: 'full' },
        { start: 6, duration: 4, motion: MOTION, layout: 'full' },
      ],
    }),
    300,
  );

  let cursor = 0;
  for (const segment of segments) {
    assert.equal(segment.startFrame, cursor, 'no gaps between shots');
    cursor += segment.durationInFrames;
  }
  assert.equal(cursor, 300, 'the shots exactly fill the scene');
});

test('segment start frames are absolute', () => {
  const segments = compile(
    scene({
      segments: [
        { start: 0, duration: 5, motion: MOTION, layout: 'full' },
        { start: 5, duration: 5, motion: MOTION, layout: 'full' },
      ],
    }),
    300,
    900,
  );

  assert.equal(segments[0]?.startFrame, 900);
  assert.equal(segments[1]?.startFrame, 1050);
});

test('a segment with its own visual cuts away; one without stays on the shot', () => {
  const segments = compile(
    scene({
      segments: [
        { start: 0, duration: 5, motion: MOTION, layout: 'full' },
        {
          start: 5,
          duration: 5,
          visual: { type: 'stock_image', query: 'other' },
          motion: MOTION,
          layout: 'full',
        },
      ],
    }),
    300,
  );

  assert.equal(segments[0]?.visual.src, 'visuals/a.mp4', 'punch-in stays on the same footage');
  assert.equal(segments[1]?.visual.src, 'visuals/b.png');
});

test('only the first shot inherits the cut into the scene', () => {
  const segments = compile(
    scene({
      segments: [
        { start: 0, duration: 5, motion: MOTION, layout: 'full' },
        { start: 5, duration: 5, motion: MOTION, layout: 'full' },
      ],
    }),
    300,
  );

  assert.equal(segments[0]?.transitionIn.type, 'crossfade');
  // Inside a scene the default is a hard cut.
  assert.equal(segments[1]?.transitionIn.type, 'none');
  assert.equal(segments[1]?.transitionIn.durationInFrames, 0);
});

test('shots that no longer fit are dropped rather than flashed', () => {
  const segments = compile(
    scene({
      estimatedDuration: 10,
      segments: Array.from({ length: 12 }, (_, index) => ({
        start: index,
        duration: 1,
        motion: MOTION,
        layout: 'full' as const,
      })),
    }),
    // A two-second scene cannot hold twelve shots.
    60,
  );

  assert.ok(segments.length <= 5, `expected few shots, got ${segments.length}`);
  for (const segment of segments) {
    assert.ok(segment.durationInFrames >= 12, 'no shot shorter than 0.4s');
  }
});

test('the style scales every motion intensity', () => {
  const calm = compileSceneSegments({
    scene: scene({
      segments: [
        { start: 0, duration: 10, motion: { ...MOTION, intensity: 0.2 }, layout: 'full' },
      ],
    }),
    sceneStartFrame: 0,
    sceneDurationInFrames: 300,
    fps: FPS,
    style: resolveStyle('minimal'),
    baseVisual: BASE_VISUAL,
    segmentVisuals: new Map(),
    secondaryVisuals: new Map(),
    sceneTransition: { type: 'none', durationInFrames: 0 },
  });

  // minimal has motionScale 0.5.
  assert.equal(calm[0]?.motion.intensity, 0.1);
});

const MOTION = { type: 'push_in', intensity: 0.08, easing: 'ease_out' } as const;
