import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { useEditorialStyle } from '../theme.js';

/**
 * The bed used when no footage exists for a beat. It is deliberately quiet -
 * a slowly drifting duotone wash keyed to the style, not a stock gradient - so
 * it reads as a designed card rather than a missing asset.
 */
export const AnimatedBackground: React.FC<{ palette?: [string, string] }> = ({ palette }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const style = useEditorialStyle();

  const from = palette?.[0] ?? style.palette.paper;
  const to = palette?.[1] ?? style.palette.accentSoft;

  return (
    <AbsoluteFill style={{ backgroundColor: from, overflow: 'hidden' }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(120% 90% at 30% 20%, ${to} 0%, transparent 60%)`,
          scale: interpolate(frame, [0, Math.max(1, durationInFrames)], [1.05, 1.18], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            output: 'perceptual-scale',
          }),
          translate: interpolate(
            frame,
            [0, Math.max(1, durationInFrames)],
            ['-1% 0%', '2% -1%'],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
          ),
        }}
      />
      <AbsoluteFill
        style={{
          background: `linear-gradient(160deg, transparent 40%, ${from} 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};
