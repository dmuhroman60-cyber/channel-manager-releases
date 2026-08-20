import assert from 'node:assert/strict';
import test from 'node:test';
import type { ScenePlan } from '@avp/core';
import { TimelineSchema } from '@avp/core';
import { compileTimeline } from './compile.js';

const PLAN: ScenePlan = {
  version: 1,
  title: 'Tractors',
  style: 'historical',
  scenes: [
    {
      id: 'scene_001',
      narration: 'A blacksmith bolted an engine onto a thresher.',
      visual: { type: 'stock_video', query: 'blacksmith workshop' },
      animation: { type: 'slow_zoom_in', intensity: 0.08, easing: 'ease_out' },
      transition: { type: 'none', duration: 0 },
      overlays: [],
      segments: [],
      emphasis: [],
    },
    {
      id: 'scene_002',
      narration: 'Horses set the limit.',
      visual: { type: 'stock_image', query: 'working horses' },
      animation: { type: 'pan_right', intensity: 0.1, easing: 'ease_out' },
      transition: { type: 'crossfade', duration: 0.5 },
      overlays: [{ type: 'lower_third', text: 'Iowa, 1892', start: 0.5, duration: 2 }],
      segments: [],
      emphasis: [],
    },
  ],
};

const NARRATION = [
  { sceneId: 'scene_001', src: 'audio/scene_001.wav', durationSec: 4 },
  { sceneId: 'scene_002', src: 'audio/scene_002.wav', durationSec: 2 },
];

const VISUALS = [
  {
    sceneId: 'scene_001',
    visual: {
      kind: 'video' as const,
      src: 'visuals/scene_001.mp4',
      fit: 'cover' as const,
      sourceDurationSec: 9,
    },
  },
  {
    sceneId: 'scene_002',
    visual: { kind: 'image' as const, src: 'visuals/scene_002.png', fit: 'cover' as const },
  },
];

function compile(options = {}) {
  return compileTimeline({ plan: PLAN, narration: NARRATION, visuals: VISUALS, options });
}

test('produces a timeline that satisfies the schema', () => {
  assert.doesNotThrow(() => TimelineSchema.parse(compile()));
});

test('lays scenes back to back using the measured audio length', () => {
  const timeline = compile();

  // 4s + 0.35s padding, then 2s + 0.35s padding, at 30fps.
  assert.equal(timeline.scenes[0]?.startFrame, 0);
  assert.equal(timeline.scenes[0]?.durationInFrames, 131);
  assert.equal(timeline.scenes[1]?.startFrame, 131);
  assert.equal(timeline.durationInFrames, 202);
});

test('carries the source clip duration through for looping', () => {
  assert.equal(compile().scenes[0]?.visual.sourceDurationSec, 9);
});

test('clamps a transition to the frames actually available before it', () => {
  const timeline = compile();

  assert.equal(timeline.scenes[0]?.transitionIn.durationInFrames, 0, 'nothing precedes scene one');
  assert.equal(timeline.scenes[1]?.transitionIn.type, 'crossfade');
  assert.equal(timeline.scenes[1]?.transitionIn.durationInFrames, 15);
});

test('places overlays at absolute frames inside their scene', () => {
  const overlay = compile().scenes[1]?.overlays[0];

  assert.equal(overlay?.startFrame, 131 + 15);
  // Asked for 2s, but only 56 frames remain after the 0.5s offset in a 71-frame
  // scene: an overlay is trimmed rather than allowed to outlive its scene.
  assert.equal(overlay?.durationInFrames, 56);
});

test('emits subtitles with default styling', () => {
  const timeline = compile();

  assert.ok(timeline.subtitles);
  assert.ok(timeline.subtitles.cues.length > 0);
  assert.equal(timeline.subtitles.style.position, 'bottom');
  assert.equal(timeline.subtitles.cues[0]?.sceneId, 'scene_001');
});

test('subtitle styling is overridable without touching components', () => {
  const timeline = compile({
    subtitles: { style: { position: 'center', uppercase: true, fontSizePercent: 6 } },
  });

  assert.equal(timeline.subtitles?.style.position, 'center');
  assert.equal(timeline.subtitles?.style.uppercase, true);
  assert.equal(timeline.subtitles?.style.fontSizePercent, 6);
  // Untouched keys keep their defaults.
  assert.equal(timeline.subtitles?.style.fontWeight, 700);
});

test('subtitles can be turned off entirely', () => {
  assert.equal(compile({ subtitles: { enabled: false } }).subtitles, undefined);
});

test('subtitle cues line up with the scenes they belong to', () => {
  const timeline = compile();

  for (const cue of timeline.subtitles?.cues ?? []) {
    const scene = timeline.scenes.find((candidate) => candidate.id === cue.sceneId)!;
    assert.ok(cue.startFrame >= scene.startFrame, `${cue.text} starts before its scene`);
    assert.ok(
      cue.startFrame + cue.durationInFrames <= scene.startFrame + scene.durationInFrames,
      `${cue.text} runs past its scene`,
    );
  }
});

test('rejects a plan whose narration was never synthesized', () => {
  assert.throws(
    () =>
      compileTimeline({
        plan: PLAN,
        narration: [NARRATION[0]!],
        visuals: VISUALS,
      }),
    /Missing narration audio for scene_002/,
  );
});

test('the editorial style is resolved into the timeline', () => {
  const timeline = compile();

  assert.equal(timeline.style?.id, 'historical');
  assert.equal(timeline.style?.palette.accent, '#d9a441');
  // Subtitles inherit the video's look rather than carrying their own defaults.
  assert.equal(timeline.subtitles?.style.fontFamily, timeline.style?.fonts.body);
});

test('every scene compiles to at least one shot', () => {
  for (const scene of compile().scenes) {
    assert.ok(scene.segments.length >= 1, `${scene.id} has no segments`);
    assert.equal(scene.segments[0]?.startFrame, scene.startFrame);

    const last = scene.segments[scene.segments.length - 1]!;
    assert.equal(
      last.startFrame + last.durationInFrames,
      scene.startFrame + scene.durationInFrames,
      `${scene.id} segments do not fill the scene`,
    );
  }
});

test('an overridden style changes the compiled tokens', () => {
  const timeline = compile({ style: 'news' });

  assert.equal(timeline.style?.id, 'news');
  assert.equal(timeline.style?.defaultTransition, 'wipe_left');
});
