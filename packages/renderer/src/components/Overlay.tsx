import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import type { TimelineOverlay } from '@avp/core';

const FADE_FRAMES = 8;

export const Overlay: React.FC<{ overlay: TimelineOverlay }> = ({ overlay }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(
    frame,
    [0, FADE_FRAMES, overlay.durationInFrames - FADE_FRAMES, overlay.durationInFrames],
    [0, 1, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  const isTitle = overlay.type === 'title';

  return (
    <AbsoluteFill
      style={{
        opacity,
        alignItems: isTitle ? 'center' : 'flex-start',
        justifyContent: isTitle ? 'center' : 'flex-end',
        padding: '6%',
      }}
    >
      <div
        style={{
          fontFamily: 'Inter, Helvetica, Arial, sans-serif',
          fontSize: isTitle ? 96 : 46,
          fontWeight: 700,
          color: 'white',
          background: isTitle ? 'transparent' : 'rgba(0,0,0,0.55)',
          padding: isTitle ? 0 : '14px 28px',
          borderRadius: 10,
          borderLeft: isTitle ? 'none' : '6px solid #ffcc33',
          textShadow: '0 4px 20px rgba(0,0,0,0.6)',
        }}
      >
        {overlay.text}
      </div>
    </AbsoluteFill>
  );
};
