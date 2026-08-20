import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import { startFakeOpenAi } from './fake-openai-server.js';
import { startFakePexels } from './fake-pexels-server.js';
import { runPipeline } from './run-pipeline.js';

const SCRIPT_PATH = join(process.cwd(), 'examples', 'script.txt');
const FIXTURE_PATH = new URL('./__fixtures__/llm-scene-plan.json', import.meta.url);

/**
 * Drives the real `LlmDirectorAgent` and the real `OpenAiLlmProvider` over real
 * HTTP against a local stand-in for the API.
 *
 * This proves the plumbing around the model - request shape, JSON envelope,
 * schema validation, segment rescaling, asset resolution, compilation. It proves
 * nothing about whether a model makes good editorial choices; only a real key
 * can show that.
 */
test('an LLM-shaped plan drives the whole pipeline', async (t) => {
  const script = await readFile(SCRIPT_PATH, 'utf8');
  const planJson = await readFile(FIXTURE_PATH, 'utf8');

  const openai = await startFakeOpenAi({ replies: [{ content: planJson }] });
  const pexels = await startFakePexels({
    clip: new Uint8Array(Buffer.from('fake clip bytes')),
    clipDurationSec: 6,
  });
  const workDir = await mkdtemp(join(tmpdir(), 'avp-llm-'));

  t.after(async () => {
    await openai.close();
    await pexels.close();
    await rm(workDir, { recursive: true, force: true });
  });

  const warnings: string[] = [];
  const result = await runPipeline({
    script,
    workDir,
    assetLibraryDir: join(workDir, 'empty-library'),
    outputPath: join(workDir, 'unused.mp4'),
    dryRun: true,
    env: {
      OPENAI_API_KEY: 'test-key',
      OPENAI_BASE_URL: openai.baseUrl,
      OPENAI_MODEL: 'gpt-4o-mini',
      PEXELS_API_KEY: 'test-key',
      PEXELS_BASE_URL: pexels.baseUrl,
      VIDEO_FPS: '30',
    } as NodeJS.ProcessEnv,
    log: (message) => {
      if (message.includes('warning:')) warnings.push(message);
    },
  });

  await t.test('the LLM Director was selected and called once', () => {
    assert.equal(openai.requests.length, 1);
    assert.equal(openai.requests[0]?.authorization, 'Bearer test-key');
    assert.equal(openai.requests[0]?.model, 'gpt-4o-mini');
  });

  await t.test('the editorial rules reached the model', () => {
    const system = openai.requests[0]?.system ?? '';
    assert.match(system, /one scene is NOT one visual/i);
    assert.match(system, /every one needs an editorial reason/i);
    assert.match(system, /at most ONE graphic per scene/i);
    assert.match(openai.requests[0]?.user ?? '', /blacksmith in Iowa/);
  });

  await t.test('the plan the model returned survived validation', () => {
    assert.equal(result.plan.scenes.length, 11);
    assert.equal(result.plan.style, 'historical');
    // Ids are renumbered no matter what the model chose to emit.
    assert.deepEqual(
      result.plan.scenes.map((scene) => scene.id).slice(0, 3),
      ['scene_001', 'scene_002', 'scene_003'],
    );
  });

  await t.test('the narration was reproduced, so nothing warned', () => {
    assert.deepEqual(warnings, []);
  });

  await t.test('segments were rescaled onto the measured audio', () => {
    for (const scene of result.timeline.scenes) {
      assert.ok(scene.segments.length >= 1);
      assert.equal(scene.segments[0]?.startFrame, scene.startFrame);

      let cursor = scene.startFrame;
      for (const segment of scene.segments) {
        assert.equal(segment.startFrame, cursor, `${segment.id} is not contiguous`);
        cursor += segment.durationInFrames;
      }
      assert.equal(cursor, scene.startFrame + scene.durationInFrames);
    }
  });

  await t.test("the model's editorial choices reached the timeline", () => {
    const segments = result.timeline.scenes.flatMap((scene) => scene.segments);
    const graphics = segments.filter((segment) => segment.graphic);

    const types = new Set(graphics.map((segment) => segment.graphic!.type));
    assert.ok(types.has('title_card'));
    assert.ok(types.has('statistic'));
    assert.ok(types.has('comparison'));
    assert.ok(types.has('timeline'));
    assert.ok(types.has('callout'));

    const layouts = new Set(segments.map((segment) => segment.layout));
    assert.ok(layouts.has('split_screen'));
    assert.ok(layouts.has('picture_in_picture'));
    assert.ok(layouts.has('blur_background'));

    const motions = new Set(segments.map((segment) => segment.motion.type));
    assert.ok(motions.size >= 5, `expected varied camera work, got ${[...motions].join(',')}`);
  });

  await t.test('every scene got its own treatment', () => {
    const signatures = result.timeline.scenes.map((scene) =>
      scene.segments.map((s) => `${s.motion.type}/${s.layout}/${s.graphic?.type ?? '-'}`).join('|'),
    );
    assert.equal(new Set(signatures).size, signatures.length, 'two scenes are identical');
  });

  await t.test('the search queries the model wrote were used', () => {
    assert.ok(pexels.queries.some((query) => /blacksmith/i.test(query)));
    assert.ok(pexels.queries.some((query) => /tractor/i.test(query)));
  });

  await t.test('the video lands in the 60-90 second target', () => {
    const seconds = result.timeline.durationInFrames / result.timeline.fps;
    assert.ok(seconds >= 60 && seconds <= 90, `${seconds.toFixed(1)}s is outside the target`);
  });
});

test('a paraphrasing Director is caught, not silently accepted', async (t) => {
  const rewritten = {
    version: 1,
    title: 'Rewritten',
    style: 'historical',
    scenes: [
      {
        id: 'scene_001',
        // Plausible, fluent, and not what the user wrote.
        narration: 'Tractors transformed agriculture across the twentieth century.',
        estimatedDuration: 5,
        visual: { type: 'stock_video', query: 'tractor field' },
        animation: { type: 'push_in', intensity: 0.08, easing: 'ease_out' },
        transition: { type: 'none', duration: 0 },
        segments: [],
        overlays: [],
        emphasis: [],
      },
    ],
  };

  const openai = await startFakeOpenAi({ replies: [{ content: JSON.stringify(rewritten) }] });
  const workDir = await mkdtemp(join(tmpdir(), 'avp-llm-'));
  t.after(async () => {
    await openai.close();
    await rm(workDir, { recursive: true, force: true });
  });

  const warnings: string[] = [];
  await runPipeline({
    script: await readFile(SCRIPT_PATH, 'utf8'),
    workDir,
    assetLibraryDir: join(workDir, 'empty-library'),
    outputPath: join(workDir, 'unused.mp4'),
    dryRun: true,
    env: {
      OPENAI_API_KEY: 'test-key',
      OPENAI_BASE_URL: openai.baseUrl,
      VIDEO_FPS: '30',
    } as NodeJS.ProcessEnv,
    log: (message) => {
      if (message.includes('warning:')) warnings.push(message);
    },
  });

  assert.equal(warnings.length, 1, 'the drift should be reported');
  assert.match(warnings[0]!, /reproduces only/);
  assert.match(warnings[0]!, /what will be spoken/);
});

test('a malformed first response is retried through the pipeline', async (t) => {
  const planJson = await readFile(FIXTURE_PATH, 'utf8');
  const openai = await startFakeOpenAi({
    replies: [{ content: '{"version": 1, "scenes": [' }, { content: planJson }],
  });
  const workDir = await mkdtemp(join(tmpdir(), 'avp-llm-'));
  t.after(async () => {
    await openai.close();
    await rm(workDir, { recursive: true, force: true });
  });

  const result = await runPipeline({
    script: await readFile(SCRIPT_PATH, 'utf8'),
    workDir,
    assetLibraryDir: join(process.cwd(), 'assets', 'library'),
    outputPath: join(workDir, 'unused.mp4'),
    dryRun: true,
    env: {
      OPENAI_API_KEY: 'test-key',
      OPENAI_BASE_URL: openai.baseUrl,
      VIDEO_FPS: '30',
    } as NodeJS.ProcessEnv,
  });

  assert.equal(openai.requests.length, 2);
  assert.equal(result.plan.scenes.length, 11);
});
