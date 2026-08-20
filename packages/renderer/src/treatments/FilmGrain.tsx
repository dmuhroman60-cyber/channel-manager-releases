import React, { useMemo } from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';

const TILE = 128;

/**
 * Film grain, in plain CSS: the Remotion skill's order of preference puts web
 * techniques ahead of WebGL, and this keeps renders off the GPU path entirely.
 *
 * An SVG `feTurbulence` filter is the obvious way to do this and was the first
 * implementation, but Chromium re-rasterised it every frame and made rendering
 * roughly seven times slower. Instead a noise tile is generated once, cached, and
 * repositioned each frame - the grain still crawls, at effectively no cost.
 *
 * The tile is seeded through Remotion's `random()`, so every worker and every
 * re-render produces identical grain.
 */
export const FilmGrain: React.FC<{ amount: number }> = ({ amount }) => {
  const frame = useCurrentFrame();
  const tile = useMemo(() => createNoiseTile(), []);

  if (amount <= 0 || !tile) return null;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        backgroundImage: `url(${tile})`,
        backgroundRepeat: 'repeat',
        // Shifting the tile is what makes the grain move rather than sit still.
        backgroundPosition: `${Math.floor(random(`gx-${frame}`) * TILE)}px ${Math.floor(
          random(`gy-${frame}`) * TILE,
        )}px`,
        opacity: amount,
        mixBlendMode: 'overlay',
      }}
    />
  );
};

/** A monochrome noise tile as a data URI. Generated once per page. */
function createNoiseTile(): string | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = TILE;
  canvas.height = TILE;

  const context = canvas.getContext('2d');
  if (!context) return null;

  const image = context.createImageData(TILE, TILE);
  for (let pixel = 0; pixel < TILE * TILE; pixel++) {
    const value = Math.round(random(`grain-${pixel}`) * 255);
    image.data[pixel * 4] = value;
    image.data[pixel * 4 + 1] = value;
    image.data[pixel * 4 + 2] = value;
    image.data[pixel * 4 + 3] = 255;
  }

  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}
