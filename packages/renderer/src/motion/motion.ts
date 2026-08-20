import { Easing, interpolate } from 'remotion';
import type { EasingName, Motion } from '@avp/core';

/**
 * Camera moves, expressed as CSS `scale` and `translate` rather than a
 * `transform` string: individual properties stay readable in the Studio
 * inspector and compose without ordering surprises.
 */

type EasingFn = (input: number) => number;

export function easingFor(name: EasingName): EasingFn {
  switch (name) {
    case 'linear':
      return Easing.linear;
    case 'ease_in_out':
      return Easing.bezier(0.65, 0, 0.35, 1);
    case 'spring':
      return Easing.spring({ damping: 200 });
    case 'ease_out':
    default:
      // The standard cinematic decelerate.
      return Easing.bezier(0.16, 1, 0.3, 1);
  }
}

export interface MotionValues {
  scale: number;
  translate: string;
}

/**
 * `frame` is local to the segment and `durationInFrames` is its length, so every
 * move completes exactly within its own shot.
 */
export function motionValues(
  motion: Motion,
  frame: number,
  durationInFrames: number,
  fps: number,
): MotionValues {
  const span = Math.max(1, durationInFrames);
  const easing = easingFor(motion.easing);
  const intensity = motion.intensity;

  const ramp = (from: number, to: number, over = span): number =>
    interpolate(frame, [0, over], [from, to], {
      easing,
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      output: 'perceptual-scale',
    });

  const slide = (from: number, to: number): number =>
    interpolate(frame, [0, span], [from, to], {
      easing,
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

  switch (motion.type) {
    case 'none':
      return { scale: 1, translate: '0% 0%' };

    case 'slow_zoom_in':
    case 'push_in':
      return { scale: ramp(1, 1 + intensity), translate: '0% 0%' };

    case 'slow_zoom_out':
    case 'pull_out':
      return { scale: ramp(1 + intensity, 1), translate: '0% 0%' };

    case 'punch_in': {
      // A punch-in is a cut to a tighter frame that settles fast, then creeps.
      const snap = Math.max(1, Math.round(fps * 0.45));
      return {
        scale:
          ramp(1 + intensity * 0.4, 1 + intensity, snap) +
          interpolate(frame, [snap, span], [0, intensity * 0.25], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }),
        translate: '0% 0%',
      };
    }

    case 'pan_left':
    case 'pan_right':
    case 'pan_up':
    case 'pan_down': {
      // Panning needs overscan, otherwise there is nothing to pan into.
      const overscan = 1 + Math.max(intensity, 0.06);
      const travel = (overscan - 1) * 50;
      const shift = slide(travel, -travel);

      if (motion.type === 'pan_left') return { scale: overscan, translate: `${-shift}% 0%` };
      if (motion.type === 'pan_right') return { scale: overscan, translate: `${shift}% 0%` };
      if (motion.type === 'pan_up') return { scale: overscan, translate: `0% ${-shift}%` };
      return { scale: overscan, translate: `0% ${shift}%` };
    }

    case 'parallax': {
      // The foreground plane. `ImageClip` draws a slower backdrop behind it.
      const overscan = 1 + Math.max(intensity * 1.4, 0.08);
      const travel = (overscan - 1) * 40;
      return { scale: overscan, translate: `${slide(travel, -travel)}% ${slide(2, -2)}%` };
    }

    case 'drift': {
      const overscan = 1 + Math.max(intensity, 0.04);
      return {
        scale: overscan,
        translate: `${slide(1.5, -1.5)}% ${slide(-1, 1)}%`,
      };
    }

    case 'reframe':
      // Starts tight and off-centre, resolves to the full frame.
      return {
        scale: ramp(1 + intensity * 2, 1),
        translate: `${slide(intensity * 40, 0)}% ${slide(intensity * 18, 0)}%`,
      };

    default:
      return { scale: 1, translate: '0% 0%' };
  }
}

/** Deterministic handheld wobble. Only applied when a segment asks for it. */
export function shakeOffset(
  amount: number,
  frame: number,
  seed: string,
): { x: number; y: number; rotate: number } {
  if (amount <= 0) return { x: 0, y: 0, rotate: 0 };

  // Two out-of-phase sines beat random jitter: it reads as a hand, not a glitch.
  const slow = Math.sin((frame / 11) * Math.PI * 2 + seed.length);
  const fast = Math.sin((frame / 3.7) * Math.PI * 2 + seed.length * 1.7);

  return {
    x: (slow * 0.6 + fast * 0.4) * amount * 8,
    y: (Math.cos((frame / 9) * Math.PI * 2) * 0.7 + fast * 0.3) * amount * 6,
    rotate: slow * amount * 0.25,
  };
}
