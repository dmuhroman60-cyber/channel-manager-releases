import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { EditorialStyleId, ScenePlan, Timeline } from '@avp/core';
import { formatTimecode } from '@avp/core';
import { VisualAgent, VoiceAgent } from '@avp/agents';
import { compileTimeline } from '@avp/timeline';
import { RemotionRenderer } from '@avp/renderer';
import {
  createAssetStore,
  createDirector,
  createTts,
  createVisualProviders,
  readConfig,
} from './config.js';

export interface RunPipelineOptions {
  script: string;
  title?: string;
  targetDurationSec?: number;
  /** Job artefacts (plan, timeline, assets) are written here. */
  workDir: string;
  assetLibraryDir: string;
  outputPath: string;
  /** Stop after the timeline is written - no browser, no render. */
  dryRun?: boolean;
  /** Subtitles are burned in by default. */
  subtitles?: boolean;
  /** Overrides the editorial style the Director would choose. */
  style?: EditorialStyleId;
  env?: NodeJS.ProcessEnv;
  log?: (message: string) => void;
}

export interface RunPipelineResult {
  jobDir: string;
  planPath: string;
  timelinePath: string;
  outputPath: string | null;
  plan: ScenePlan;
  timeline: Timeline;
}

/**
 * The MVP pipeline, one stage per line:
 *   script -> scene plan -> narration -> visuals -> timeline -> MP4
 *
 * Later phases (research, subtitles, music, QC, upload) become additional stages
 * between these; none of them require changing the ones already here.
 */
export async function runPipeline(options: RunPipelineOptions): Promise<RunPipelineResult> {
  const env = options.env ?? process.env;
  const log = options.log ?? (() => {});

  const jobDir = resolve(options.workDir);
  const publicDir = join(jobDir, 'public');
  await mkdir(publicDir, { recursive: true });

  const config = readConfig(env, resolve(options.assetLibraryDir));
  const assets = createAssetStore(publicDir);

  // 1. Director Agent: script -> scene plan
  const director = createDirector(env, (message) => log(`      warning: ${message}`));
  log(`[1/5] planning scenes with ${director.name}`);
  const plan = await director.plan({
    script: options.script,
    ...(options.title ? { title: options.title } : {}),
    ...(options.targetDurationSec ? { targetDurationSec: options.targetDurationSec } : {}),
    ...(options.style ? { style: options.style } : {}),
  });
  const planPath = join(jobDir, 'scene-plan.json');
  await writeFile(planPath, JSON.stringify(plan, null, 2));
  log(`      ${plan.scenes.length} scenes, ${plan.style} style: "${plan.title}"`);

  // 2. Voice Agent: narration audio (its measured length drives all timing)
  const tts = createTts(env, (message) => log(`      warning: ${message}`));
  log(`[2/5] synthesizing narration with ${tts.name}`);
  const narration = await new VoiceAgent(tts, assets).narrate(plan, config.voiceId);

  // 3. Visual Agent: query -> concrete asset
  const visualProviders = createVisualProviders(config, (message) => log(`      warning: ${message}`));
  log(`[3/5] resolving visuals via ${visualProviders.map((p) => p.name).join(' -> ')}`);
  const visuals = await new VisualAgent(visualProviders, assets).resolve(plan);
  for (const entry of visuals) {
    log(`      ${entry.sceneId}: ${entry.visual.kind} via ${entry.providerName}`);
  }

  // 4. Compile the render-ready timeline
  log('[4/5] compiling timeline');
  const timeline = compileTimeline({
    plan,
    narration,
    visuals,
    options: {
      fps: config.fps,
      width: config.width,
      height: config.height,
      subtitles: { enabled: options.subtitles !== false },
      ...(options.style ? { style: options.style } : {}),
    },
  });
  const timelinePath = join(jobDir, 'timeline.json');
  await writeFile(timelinePath, JSON.stringify(timeline, null, 2));
  const segments = timeline.scenes.flatMap((scene) => scene.segments);
  log(
    `      ${timeline.scenes.length} scenes, ${segments.length} shots, ` +
      `${segments.filter((segment) => segment.graphic).length} graphics, ` +
      `${timeline.subtitles?.cues.length ?? 0} subtitle cues, ` +
      `${formatTimecode(timeline.durationInFrames / timeline.fps)} total`,
  );

  if (options.dryRun) {
    log('[5/5] skipped render (--dry-run)');
    return { jobDir, planPath, timelinePath, outputPath: null, plan, timeline };
  }

  // 5. Remotion turns the timeline into pixels
  log('[5/5] rendering with Remotion');
  let lastReported = -1;
  const renderer = new RemotionRenderer({
    ...(env.REMOTION_BROWSER_EXECUTABLE
      ? { browserExecutable: env.REMOTION_BROWSER_EXECUTABLE }
      : {}),
    onBundleProgress: (percent) => {
      if (percent === 100) log('      bundled');
    },
  });
  const result = await renderer.render({
    timeline,
    publicDir,
    outputPath: resolve(options.outputPath),
    onProgress: (progress) => {
      const percent = Math.floor(progress * 100);
      if (percent >= lastReported + 10) {
        lastReported = percent;
        log(`      ${percent}%`);
      }
    },
  });

  return { jobDir, planPath, timelinePath, outputPath: result.outputPath, plan, timeline };
}
