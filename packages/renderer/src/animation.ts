import { interpolate } from 'remotion';
import type { Animation } from '@avp/core';

/**
 * Maps an animation description onto a CSS transform. Panning needs the image to
 * be over-scanned first, otherwise there is nothing to pan into.
 */
export function animationTransform(animation: Animation, progress: number): string {
  const { type, intensity } = animation;

  if (type === 'none') return 'scale(1)';

  if (type === 'slow_zoom_in' || type === 'slow_zoom_out') {
    const from = type === 'slow_zoom_in' ? 1 : 1 + intensity;
    const to = type === 'slow_zoom_in' ? 1 + intensity : 1;
    return `scale(${interpolate(progress, [0, 1], [from, to])})`;
  }

  const overscan = 1 + Math.max(intensity, 0.06);
  const travel = (overscan - 1) * 50; // percent of the element, per side
  const shift = interpolate(progress, [0, 1], [travel, -travel]);

  switch (type) {
    case 'pan_left':
      return `scale(${overscan}) translate3d(${-shift}%, 0, 0)`;
    case 'pan_right':
      return `scale(${overscan}) translate3d(${shift}%, 0, 0)`;
    case 'pan_up':
      return `scale(${overscan}) translate3d(0, ${-shift}%, 0)`;
    case 'pan_down':
      return `scale(${overscan}) translate3d(0, ${shift}%, 0)`;
    default:
      return 'scale(1)';
  }
}
