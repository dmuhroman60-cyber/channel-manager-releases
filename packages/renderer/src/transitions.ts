import type React from 'react';
import { Easing, interpolate } from 'remotion';
import type { TimelineTransition } from '@avp/core';

/**
 * Transitions are interpolated here rather than delegated to
 * `<TransitionSeries>`.
 *
 * `TransitionSeries` shortens the composition by each transition's length, which
 * would mean the Timeline no longer states true frame positions - and narration
 * is pinned to those positions. Owning the maths keeps audio and picture in sync
 * and keeps the timeline the single source of truth.
 */

/** Cuts that play over the outgoing scene need it still on screen underneath. */
export function needsPreRoll(type: TimelineTransition['type']): boolean {
  return (
    type === 'crossfade' ||
    type === 'wipe_left' ||
    type === 'wipe_right' ||
    type === 'slide_left' ||
    type === 'whip_pan'
  );
}

export interface TransitionRender {
  style: React.CSSProperties;
  /** A colour the shot passes through, drawn on top and fading out. */
  flash: string | null;
}

export function transitionStyle(
  transition: TimelineTransition,
  frame: number,
): TransitionRender {
  const span = transition.durationInFrames;
  if (span <= 0 || transition.type === 'none') return { style: {}, flash: null };

  const progress = interpolate(frame, [0, span], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  switch (transition.type) {
    case 'crossfade':
    case 'fade_to_black':
      return { style: { opacity: progress }, flash: null };

    case 'dip_to_white':
      return { style: {}, flash: `rgba(255, 255, 255, ${(1 - progress).toFixed(3)})` };

    case 'wipe_left':
      return { style: { clipPath: `inset(0 0 0 ${(1 - progress) * 100}%)` }, flash: null };

    case 'wipe_right':
      return { style: { clipPath: `inset(0 ${(1 - progress) * 100}% 0 0)` }, flash: null };

    case 'slide_left':
      return { style: { translate: `${(1 - progress) * 100}% 0%` }, flash: null };

    case 'whip_pan':
      return {
        style: {
          translate: `${(1 - progress) * 42}% 0%`,
          filter: `blur(${((1 - progress) * 18).toFixed(1)}px)`,
          opacity: Math.min(1, progress * 2),
        },
        flash: null,
      };

    default:
      return { style: { opacity: progress }, flash: null };
  }
}
