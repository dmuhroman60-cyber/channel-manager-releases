import React from 'react';
import { AbsoluteFill } from 'remotion';

/**
 * Darkens the corners so the eye lands where the frame is brightest. A plain
 * radial gradient does the whole job.
 */
export const Vignette: React.FC<{ amount: number }> = ({ amount }) => {
  if (amount <= 0) return null;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        background:
          `radial-gradient(ellipse 74% 74% at 50% 48%, ` +
          `rgba(0,0,0,0) 40%, rgba(0,0,0,${(amount * 0.85).toFixed(3)}) 100%)`,
      }}
    />
  );
};
