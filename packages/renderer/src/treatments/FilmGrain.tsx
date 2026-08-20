import React, { useMemo } from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';

const TILE = 128;

/**
 * Grain is drawn as low-contrast deviation around mid-grey, and the tile is
 * scaled up so the structure is coarse.
 *
 * Full-range per-pixel noise was the first attempt and it is incompressible:
 * h264 spent 35 Mbps encoding it, an 81-second video weighing 351 MB. Real film
 * grain is subtle and clumped, which both looks right and costs almost nothing.
 */
const CONTRAST = 26;
const TILE_SCALE = 2;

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
        backgroundSize: `${TILE * TILE_SCALE}px ${TILE * TILE_SCALE}px`,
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

/** A low-contrast monochrome noise tile as a data URI. Generated once per page. */
function createNoiseTile(): string | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = TILE;
  canvas.height = TILE;

  const context = canvas.getContext('2d');
  if (!context) return null;

  const image = context.createImageData(TILE, TILE);
  for (let pixel = 0; pixel < TILE * TILE; pixel++) {
    // Centred on mid-grey: under `overlay`, 128 is a no-op, so the deviation is
    // the whole effect.
    const value = Math.round(128 + (random(`grain-${pixel}`) - 0.5) * CONTRAST * 2);
    image.data[pixel * 4] = value;
    image.data[pixel * 4 + 1] = value;
    image.data[pixel * 4 + 2] = value;
    image.data[pixel * 4 + 3] = 255;
  }

  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}
