import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import { startFakePexels } from './fake-pexels-server.js';
import { runPipeline } from './run-pipeline.js';

const SCRIPT =
  'A blacksmith bolted a gasoline engine onto a grain thresher. ' +
  'Horses set the limit before that machine arrived on the farm. ' +
  'The tractor removed that ceiling almost overnight.';

/**
 * Exercises the whole phase-2 path offline: heuristic planning, silent narration,
 * a Pexels-shaped search, a real HTTP download into the job directory, and a
 * compiled timeline with subtitles. Only the render is skipped.
 */
test('runs script -> pexels -> timeline without any API key', async (t) => {
  const clip = new Uint8Array(Buffer.from('pretend this is webm video data'));
  // 5s: longer than the provider's 4s floor, shorter than some scenes, so the
  // renderer's looping path is the one being described here.
  const pexels = await startFakePexels({ clip, clipDurationSec: 5 });
  const workDir = await mkdtemp(join(tmpdir(), 'avp-pipeline-'));

  t.after(async () => {
    await pexels.close();
    await rm(workDir, { recursive: true, force: true });
  });

  const result = await runPipeline({
    script: SCRIPT,
    workDir,
    assetLibraryDir: join(workDir, 'empty-library'),
    outputPath: join(workDir, 'unused.mp4'),
    dryRun: true,
    env: {
      PEXELS_API_KEY: 'test-key',
      PEXELS_BASE_URL: pexels.baseUrl,
      VIDEO_FPS: '30',
    } as NodeJS.ProcessEnv,
  });

  // Pexels only serves stock_video; other scene types fall through to the
  // library and the card provider, which is what keeps the chain honest.
  const videoScenes = result.plan.scenes.filter((scene) => scene.visual.type === 'stock_video');

  await t.test('searches Pexels once per stock_video scene', () => {
    assert.ok(videoScenes.length > 0, 'the plan should contain stock_video scenes');
    assert.equal(pexels.queries.length, videoScenes.length);
    assert.ok(pexels.queries.every((query) => query.length > 0));
  });

  await t.test('downloads each clip into the job asset directory', async () => {
    assert.equal(pexels.downloads.length, videoScenes.length);

    const first = result.timeline.scenes[0]!;
    assert.equal(first.visual.kind, 'video');
    assert.equal(first.visual.src, 'visuals/scene_001.webm');

    const onDisk = await readFile(join(workDir, 'public', first.visual.src!));
    assert.deepEqual(new Uint8Array(onDisk), clip, 'the downloaded bytes are the served bytes');
  });

  await t.test('records the source duration so short clips can loop', () => {
    assert.equal(result.timeline.scenes[0]?.visual.sourceDurationSec, 5);
  });

  await t.test('keeps Pexels attribution on every downloaded clip', () => {
    const clips = result.timeline.scenes.filter((scene) => scene.visual.kind === 'video');
    assert.equal(clips.length, videoScenes.length);
    for (const scene of clips) {
      assert.match(scene.visual.credit ?? '', /^Pexels \/ Local Fake/);
    }
  });

  await t.test('leaves non-video scenes to the fallback providers', () => {
    const others = result.timeline.scenes.filter((scene) => scene.visual.kind !== 'video');
    assert.ok(others.length > 0);
    for (const scene of others) {
      assert.doesNotMatch(scene.visual.credit ?? '', /Pexels/);
    }
  });

  await t.test('compiles subtitles covering the narration', () => {
    const cues = result.timeline.subtitles?.cues ?? [];
    assert.ok(cues.length >= result.timeline.scenes.length);

    const spoken = cues.map((cue) => cue.text).join(' ');
    assert.ok(spoken.includes('blacksmith'), 'narration words reach the subtitle track');
    assert.ok(spoken.includes('tractor'));
  });

  await t.test('writes the plan and the timeline to disk', async () => {
    const timeline = JSON.parse(await readFile(result.timelinePath, 'utf8'));
    assert.equal(timeline.version, 1);
    assert.ok(timeline.subtitles.cues.length > 0);
  });
});

test('falls back to bundled visuals when Pexels is unreachable', async (t) => {
  const workDir = await mkdtemp(join(tmpdir(), 'avp-pipeline-'));
  t.after(() => rm(workDir, { recursive: true, force: true }));

  const result = await runPipeline({
    script: 'A short script about a tractor in a field.',
    workDir,
    assetLibraryDir: join(process.cwd(), 'assets', 'library'),
    outputPath: join(workDir, 'unused.mp4'),
    dryRun: true,
    env: {
      PEXELS_API_KEY: 'test-key',
      // Nothing is listening here, so every search fails.
      PEXELS_BASE_URL: 'http://127.0.0.1:1',
      VIDEO_FPS: '30',
    } as NodeJS.ProcessEnv,
  });

  const kinds = result.timeline.scenes.map((scene) => scene.visual.kind);
  assert.ok(kinds.every((kind) => kind !== 'video'), 'no clip was downloaded');
  assert.ok(result.timeline.scenes.every((scene) => scene.visual.src || scene.visual.text));
});
