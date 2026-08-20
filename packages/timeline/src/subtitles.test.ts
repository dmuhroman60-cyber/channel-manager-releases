import assert from 'node:assert/strict';
import test from 'node:test';
import type { WordTiming } from '@avp/core';
import { buildSubtitleCues } from './subtitles.js';

const FPS = 30;

function words(pairs: Array<[string, number, number]>): WordTiming[] {
  return pairs.map(([word, startSec, endSec]) => ({ word, startSec, endSec }));
}

test('uses reported word timings verbatim', () => {
  const cues = buildSubtitleCues(
    [
      {
        sceneId: 'scene_001',
        text: 'Hello there friend',
        startSec: 0,
        durationSec: 3,
        wordTimings: words([
          ['Hello', 0, 0.5],
          ['there', 0.6, 1.1],
          ['friend', 1.2, 2.4],
        ]),
      },
    ],
    FPS,
  );

  assert.equal(cues.length, 1);
  assert.equal(cues[0]?.text, 'Hello there friend');
  assert.equal(cues[0]?.startFrame, 0);
  assert.equal(cues[0]?.durationInFrames, 72); // 2.4s at 30fps
  assert.equal(cues[0]?.sceneId, 'scene_001');
});

test('offsets cues by the scene start', () => {
  const cues = buildSubtitleCues(
    [
      {
        sceneId: 'scene_002',
        text: 'Later words',
        startSec: 10,
        durationSec: 2,
        wordTimings: words([
          ['Later', 0, 0.8],
          ['words', 0.9, 1.8],
        ]),
      },
    ],
    FPS,
  );

  assert.equal(cues[0]?.startFrame, 300);
  assert.equal(cues[0]?.durationInFrames, 54);
});

test('splits long narration into readable cues', () => {
  const text =
    'The tractor removed that ceiling overnight and by nineteen fifty one farmer ' +
    'could handle four hundred acres alone which emptied the countryside';

  const cues = buildSubtitleCues(
    [{ sceneId: 'scene_001', text, startSec: 0, durationSec: 12 }],
    FPS,
  );

  assert.ok(cues.length >= 3, `expected several cues, got ${cues.length}`);
  for (const cue of cues) {
    assert.ok(cue.text.length <= 42, `cue too long: "${cue.text}"`);
  }

  // Every word survives the split, in order.
  assert.equal(cues.map((cue) => cue.text).join(' '), text);
});

test('cues never overlap and stay inside the scene', () => {
  const cues = buildSubtitleCues(
    [
      {
        sceneId: 'scene_001',
        text: 'One two three four five six seven eight nine ten eleven twelve',
        startSec: 0,
        durationSec: 8,
      },
      {
        sceneId: 'scene_002',
        text: 'Thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty',
        startSec: 8,
        durationSec: 6,
      },
    ],
    FPS,
  );

  for (let i = 1; i < cues.length; i++) {
    const previous = cues[i - 1]!;
    const current = cues[i]!;
    assert.ok(
      previous.startFrame + previous.durationInFrames <= current.startFrame,
      `cue ${i - 1} overlaps cue ${i}`,
    );
  }

  const last = cues[cues.length - 1]!;
  assert.ok(last.startFrame + last.durationInFrames <= 14 * FPS);
});

test('breaks at sentence ends once a cue is worth showing', () => {
  const cues = buildSubtitleCues(
    [
      {
        sceneId: 'scene_001',
        text: 'Horses set the limit here. The tractor removed that ceiling.',
        startSec: 0,
        durationSec: 7,
      },
    ],
    FPS,
  );

  assert.equal(cues[0]?.text, 'Horses set the limit here.');
});

test('produces no cues for empty narration', () => {
  assert.deepEqual(
    buildSubtitleCues([{ sceneId: 'scene_001', text: '', startSec: 0, durationSec: 3 }], FPS),
    [],
  );
});

test('respects a custom cue length', () => {
  const cues = buildSubtitleCues(
    [
      {
        sceneId: 'scene_001',
        text: 'alpha bravo charlie delta echo foxtrot golf hotel',
        startSec: 0,
        durationSec: 8,
      },
    ],
    FPS,
    { maxCharsPerCue: 20 },
  );

  for (const cue of cues) assert.ok(cue.text.length <= 20, `too long: ${cue.text}`);
});
