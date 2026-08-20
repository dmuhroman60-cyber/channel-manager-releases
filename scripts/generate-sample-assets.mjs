#!/usr/bin/env node
// Writes a handful of gradient PNGs into assets/library so the local visual
// provider has something to match against. Pure Node - no image dependency.
import { deflateSync } from 'node:zlib';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WIDTH = 1920;
const HEIGHT = 1080;
const LIBRARY_DIR = fileURLToPath(new URL('../assets/library/', import.meta.url));

/** File names double as the search index, so keep the words descriptive. */
const SAMPLES = [
  { name: 'iowa-farm-field-harvest.png', from: [0x2d, 0x4a, 0x1e], to: [0xd9, 0xb8, 0x4a] },
  { name: 'vintage-tractor-engine-machine.png', from: [0x3a, 0x1c, 0x14], to: [0xc4, 0x5c, 0x2a] },
  { name: 'horses-working-countryside.png', from: [0x24, 0x2b, 0x3a], to: [0x8c, 0x7b, 0x63] },
  { name: 'american-farmer-portrait-worker.png', from: [0x1b, 0x2a, 0x33], to: [0x74, 0x94, 0xa8] },
  { name: 'factory-parts-industry-fuel.png', from: [0x14, 0x14, 0x18], to: [0x6b, 0x74, 0x86] },
  { name: 'autonomous-machines-technology-future.png', from: [0x0b, 0x1c, 0x2c], to: [0x2f, 0xb8, 0xc4] },
];

async function main() {
  await mkdir(LIBRARY_DIR, { recursive: true });
  for (const sample of SAMPLES) {
    const png = encodePng(gradient(sample.from, sample.to));
    await writeFile(join(LIBRARY_DIR, sample.name), png);
    console.log(`wrote ${sample.name} (${(png.byteLength / 1024).toFixed(0)} KB)`);
  }
}

/** Diagonal two-colour gradient with a soft vignette, as raw RGB rows. */
function gradient(from, to) {
  // One extra leading byte per row: the PNG per-scanline filter type.
  const raw = Buffer.alloc(HEIGHT * (1 + WIDTH * 3));
  let offset = 0;

  for (let y = 0; y < HEIGHT; y++) {
    raw[offset++] = 0; // filter: none
    const dy = (y / (HEIGHT - 1) - 0.5) * 2;

    for (let x = 0; x < WIDTH; x++) {
      const dx = (x / (WIDTH - 1) - 0.5) * 2;
      const t = Math.min(1, Math.max(0, (dx + dy + 2) / 4));
      const vignette = 1 - 0.35 * Math.min(1, (dx * dx + dy * dy) / 2);

      for (let channel = 0; channel < 3; channel++) {
        const value = from[channel] + (to[channel] - from[channel]) * t;
        raw[offset++] = Math.round(value * vignette);
      }
    }
  }

  return raw;
}

function encodePng(raw) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(WIDTH, 0);
  header.writeUInt32BE(HEIGHT, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: truecolour RGB
  // bytes 10-12 stay zero: deflate, adaptive filtering, no interlace

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.byteLength, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
