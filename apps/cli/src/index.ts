import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EditorialStyleIdSchema } from '@avp/core';
import { runPipeline } from '@avp/pipeline';
import { parseArgs, USAGE } from './args.js';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || (!args.script && !args.text)) {
    process.stdout.write(USAGE);
    process.exit(args.help ? 0 : 1);
  }

  loadDotEnv();

  const script = args.text ?? (await readFile(resolve(args.script!), 'utf8'));
  if (!script.trim()) throw new Error('The script is empty.');

  const style = args.style ? EditorialStyleIdSchema.parse(args.style) : undefined;

  const jobId = new Date().toISOString().replace(/[:.]/g, '-');
  const outputPath = resolve(args.out ?? join(REPO_ROOT, 'out', `${jobId}.mp4`));

  const startedAt = Date.now();
  const result = await runPipeline({
    script,
    ...(args.title ? { title: args.title } : {}),
    ...(args.duration ? { targetDurationSec: args.duration } : {}),
    ...(style ? { style } : {}),
    workDir: join(REPO_ROOT, 'out', 'jobs', jobId),
    assetLibraryDir: join(REPO_ROOT, 'assets', 'library'),
    outputPath,
    dryRun: args.dryRun,
    subtitles: args.subtitles,
    log: (message) => process.stdout.write(`${message}\n`),
  });

  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
  process.stdout.write(`\nDone in ${elapsed}s\n`);
  process.stdout.write(`  scene plan: ${result.planPath}\n`);
  process.stdout.write(`  timeline:   ${result.timelinePath}\n`);
  if (result.outputPath) process.stdout.write(`  video:      ${result.outputPath}\n`);
}

/** Node can read a .env file natively; absence of one is not an error. */
function loadDotEnv(): void {
  try {
    process.loadEnvFile(join(REPO_ROOT, '.env'));
  } catch {
    // no .env - offline fallbacks apply
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`\n${error instanceof Error ? error.stack : String(error)}\n`);
  process.exit(1);
});
