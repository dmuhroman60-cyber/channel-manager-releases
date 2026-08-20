import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadEnvFile, parseEnvFile } from './env.js';

test('parses the shapes a hand-written .env actually contains', () => {
  const parsed = parseEnvFile(
    [
      '# a comment',
      '',
      'OPENAI_API_KEY=sk-plain',
      '  SPACED  =  value  ',
      'export EXPORTED=yes',
      'QUOTED="with spaces"',
      "SINGLE='single quoted'",
      'TRAILING=value # not part of it',
      'EMPTY=',
      'not a pair',
      '9INVALID=nope',
    ].join('\n'),
  );

  assert.equal(parsed.OPENAI_API_KEY, 'sk-plain');
  assert.equal(parsed.SPACED, 'value');
  assert.equal(parsed.EXPORTED, 'yes');
  assert.equal(parsed.QUOTED, 'with spaces');
  assert.equal(parsed.SINGLE, 'single quoted');
  assert.equal(parsed.TRAILING, 'value');
  assert.equal(parsed.EMPTY, '');
  assert.equal(parsed['9INVALID'], undefined);
  assert.equal(Object.keys(parsed).length, 7);
});

test('an empty exported variable does not mask the file', async (t) => {
  // Node's process.loadEnvFile skips any key already in the environment, even
  // an empty one - so a stale `export OPENAI_API_KEY=` silently won.
  const dir = await mkdtemp(join(tmpdir(), 'avp-env-'));
  const path = join(dir, '.env');
  await writeFile(path, 'AVP_TEST_EMPTY=from_file\n');

  process.env.AVP_TEST_EMPTY = '';
  t.after(async () => {
    delete process.env.AVP_TEST_EMPTY;
    await rm(dir, { recursive: true, force: true });
  });

  const applied = await loadEnvFile(path);

  assert.deepEqual(applied, ['AVP_TEST_EMPTY']);
  assert.equal(process.env.AVP_TEST_EMPTY, 'from_file');
});

test('a real exported value still wins', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'avp-env-'));
  const path = join(dir, '.env');
  await writeFile(path, 'AVP_TEST_SET=from_file\n');

  process.env.AVP_TEST_SET = 'from_shell';
  t.after(async () => {
    delete process.env.AVP_TEST_SET;
    await rm(dir, { recursive: true, force: true });
  });

  assert.deepEqual(await loadEnvFile(path), []);
  assert.equal(process.env.AVP_TEST_SET, 'from_shell');
});

test('a missing .env is not an error', async () => {
  assert.deepEqual(await loadEnvFile(join(tmpdir(), 'definitely-absent', '.env')), []);
});
