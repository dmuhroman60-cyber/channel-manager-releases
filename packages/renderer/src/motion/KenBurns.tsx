import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Motion } from '@avp/core';
import { motionValues, shakeOffset } from './motion.js';

/**
 * Applies a camera move to whatever it wraps.
 *
 * Motion is separated from content on purpose: the same push-in works over a
 * video, a still or a graphic, and a shot's move can be changed in the timeline
 * without touching what is being shot.
 */
export const KenBurns: React.FC<{
  motion: Motion;
  durationInFrames: number;
  shake?: number;
  seed?: string;
  children: React.ReactNode;
}> = ({ motion, durationInFrames, shake = 0, seed = 'shot', children }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const values = motionValues(motion, frame, durationInFrames, fps);
  const wobble = shakeOffset(shake, frame, seed);

  return (
    <AbsoluteFill
      style={{
        scale: values.scale,
        translate: values.translate,
      }}
    >
      <AbsoluteFill
        style={{
          translate: `${wobble.x}px ${wobble.y}px`,
          rotate: `${wobble.rotate}deg`,
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
