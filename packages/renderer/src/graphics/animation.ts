import { Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

export interface CardAnimation {
  opacity: number;
  translate: string;
}

/**
 * The house entrance for every graphic: rise and fade in fast, hold, leave
 * quietly. Sharing it is what makes ten different cards feel like one video.
 */
export function useCardAnimation(riseFrom = 2.2): CardAnimation {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const inFrames = 10;
  const outFrames = 8;

  return {
    opacity: interpolate(
      frame,
      [0, inFrames, Math.max(inFrames + 1, durationInFrames - outFrames), durationInFrames],
      [0, 1, 1, 0],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    ),
    translate: interpolate(frame, [0, inFrames], [`0% ${riseFrom}%`, '0% 0%'], {
      easing: Easing.bezier(0.16, 1, 0.3, 1),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }),
  };
}

/** 0 to 1 over the first `seconds`, for counters and bars. */
export function useReveal(seconds = 0.8): number {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return interpolate(frame, [4, 4 + seconds * fps], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
}
