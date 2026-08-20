import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { LocalAssetStore } from './local-asset-store.js';

const roots: string[] = [];

async function tempRoot(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'avp-store-'));
  roots.push(dir);
  return dir;
}

after(async () => {
  await Promise.all(roots.map((dir) => rm(dir, { recursive: true, force: true })));
});

function respondWith(body: string, headers: Record<string, string> = {}): typeof fetch {
  return (async () => new Response(body, { status: 200, headers })) as unknown as typeof fetch;
}

test('downloads a remote asset and reports a relative src', async () => {
  const root = await tempRoot();
  const store = new LocalAssetStore(root, { fetchImpl: respondWith('fake-video-bytes') });

  const stored = await store.putRemote('visuals/scene_001.mp4', 'https://cdn.example/clip.mp4');

  assert.equal(stored.src, 'visuals/scene_001.mp4');
  assert.equal(stored.localPath, join(root, 'visuals/scene_001.mp4'));
  assert.equal(await readFile(join(root, 'visuals/scene_001.mp4'), 'utf8'), 'fake-video-bytes');
});

test('throws when the download fails', async () => {
  const root = await tempRoot();
  const fetchImpl = (async () => new Response('gone', { status: 404 })) as unknown as typeof fetch;
  const store = new LocalAssetStore(root, { fetchImpl });

  await assert.rejects(
    () => store.putRemote('visuals/scene_001.mp4', 'https://cdn.example/missing.mp4'),
    /Failed to download/,
  );
});

test('refuses an oversized download and leaves nothing behind', async () => {
  const root = await tempRoot();
  const store = new LocalAssetStore(root, {
    maxDownloadBytes: 4,
    fetchImpl: respondWith('much longer than four bytes'),
  });

  await assert.rejects(
    () => store.putRemote('visuals/scene_001.mp4', 'https://cdn.example/huge.mp4'),
    /exceeded the 4 byte limit/,
  );
  await assert.rejects(() => stat(join(root, 'visuals/scene_001.mp4')), /ENOENT/);
});

test('rejects an oversized download up front when content-length says so', async () => {
  const root = await tempRoot();
  const store = new LocalAssetStore(root, {
    maxDownloadBytes: 4,
    fetchImpl: respondWith('body', { 'content-length': '999999' }),
  });

  await assert.rejects(
    () => store.putRemote('visuals/scene_001.mp4', 'https://cdn.example/huge.mp4'),
    /exceeds the 4 byte limit/,
  );
});

test('stores raw bytes under a nested key', async () => {
  const root = await tempRoot();
  const store = new LocalAssetStore(root);

  const stored = await store.putBytes('audio/scene_001.wav', new Uint8Array([1, 2, 3]));

  assert.equal(stored.src, 'audio/scene_001.wav');
  assert.equal((await readFile(join(root, 'audio/scene_001.wav'))).byteLength, 3);
});
