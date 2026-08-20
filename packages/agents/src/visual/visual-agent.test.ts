import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  AssetStore,
  ResolvedVisual,
  ScenePlan,
  StoredAsset,
  VisualProvider,
  VisualType,
} from '@avp/core';
import { VisualAgent } from './visual-agent.js';

class RecordingAssetStore implements AssetStore {
  readonly remote: Array<{ key: string; url: string }> = [];
  readonly files: Array<{ key: string; sourcePath: string }> = [];

  async putBytes(key: string): Promise<StoredAsset> {
    return { key, src: key };
  }

  async putFile(key: string, sourcePath: string): Promise<StoredAsset> {
    this.files.push({ key, sourcePath });
    return { key, src: key };
  }

  async putRemote(key: string, url: string): Promise<StoredAsset> {
    this.remote.push({ key, url });
    return { key, src: key };
  }
}

function stubProvider(
  name: string,
  supported: VisualType[],
  result: ResolvedVisual | null,
): VisualProvider & { calls: number } {
  return {
    name,
    calls: 0,
    supports: (type) => supported.includes(type),
    async find() {
      (this as { calls: number }).calls++;
      return result;
    },
  };
}

const PLAN: ScenePlan = {
  version: 1,
  title: 'Test',
  style: 'historical',
  scenes: [
    {
      id: 'scene_001',
      narration: 'A tractor crosses a field.',
      visual: { type: 'stock_video', query: 'tractor field' },
      animation: { type: 'slow_zoom_in', intensity: 0.08, easing: 'ease_out' },
      transition: { type: 'none', duration: 0 },
      overlays: [],
      segments: [],
      emphasis: [],
    },
  ],
};

test('downloads a remote clip into the asset store', async () => {
  const store = new RecordingAssetStore();
  const pexels = stubProvider('pexels-video', ['stock_video'], {
    kind: 'video',
    downloadUrl: 'https://cdn.example/tractor-1080.mp4?token=abc',
    sourceDurationSec: 9,
    credit: 'Pexels / Ada Farmer',
  });

  const resolved = await new VisualAgent([pexels], store).resolve(PLAN);

  assert.deepEqual(store.remote, [
    { key: 'visuals/scene_001.mp4', url: 'https://cdn.example/tractor-1080.mp4?token=abc' },
  ]);
  assert.equal(resolved[0]?.visual.src, 'visuals/scene_001.mp4');
  assert.equal(resolved[0]?.visual.sourceDurationSec, 9);
  assert.equal(resolved[0]?.visual.credit, 'Pexels / Ada Farmer');
  assert.equal(resolved[0]?.providerName, 'pexels-video');
});

test('falls back to the next provider when the first finds nothing', async () => {
  const store = new RecordingAssetStore();
  const pexels = stubProvider('pexels-video', ['stock_video'], null);
  const local = stubProvider('local-library', ['stock_video'], {
    kind: 'image',
    filePath: '/library/iowa-farm.png',
  });

  const resolved = await new VisualAgent([pexels, local], store).resolve(PLAN);

  assert.equal(pexels.calls, 1, 'the preferred provider is still asked first');
  assert.equal(resolved[0]?.providerName, 'local-library');
  assert.deepEqual(store.files, [
    { key: 'visuals/scene_001.png', sourcePath: '/library/iowa-farm.png' },
  ]);
  assert.equal(store.remote.length, 0);
});

test('skips providers that do not support the requested type', async () => {
  const store = new RecordingAssetStore();
  const imagesOnly = stubProvider('images-only', ['stock_image'], {
    kind: 'image',
    filePath: '/library/wrong.png',
  });
  const cards = stubProvider('generated-card', ['stock_video'], {
    kind: 'text_card',
    text: 'tractor field',
  });

  const resolved = await new VisualAgent([imagesOnly, cards], store).resolve(PLAN);

  assert.equal(imagesOnly.calls, 0);
  assert.equal(resolved[0]?.visual.kind, 'text_card');
});

test('fails loudly when no provider can resolve a scene', async () => {
  const store = new RecordingAssetStore();
  const nothing = stubProvider('nothing', ['stock_video'], null);

  await assert.rejects(
    () => new VisualAgent([nothing], store).resolve(PLAN),
    /No visual provider could resolve scene_001/,
  );
});
