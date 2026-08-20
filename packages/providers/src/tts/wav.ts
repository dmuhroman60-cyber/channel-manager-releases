/** Wraps raw signed 16-bit little-endian PCM in a canonical 44-byte WAV header. */
export function pcm16ToWav(pcm: Uint8Array, sampleRate: number, channels = 1): Uint8Array {
  const blockAlign = channels * 2;
  const buffer = Buffer.alloc(44 + pcm.byteLength);

  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + pcm.byteLength, 4);
  buffer.write('WAVE', 8, 'ascii');
  buffer.write('fmt ', 12, 'ascii');
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // format: PCM
  buffer.writeUInt16LE(channels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * blockAlign, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(16, 34); // bits per sample
  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(pcm.byteLength, 40);
  buffer.set(pcm, 44);

  return new Uint8Array(buffer);
}

export function pcm16DurationSec(byteLength: number, sampleRate: number, channels = 1): number {
  return byteLength / (sampleRate * channels * 2);
}
