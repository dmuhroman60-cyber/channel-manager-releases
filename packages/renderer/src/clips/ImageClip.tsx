import React from 'react';
import { AbsoluteFill, Img } from 'remotion';
import type { TimelineVisual } from '@avp/core';
import { resolveSrc } from '../util.js';

/**
 * A still. `parallax` renders the same picture twice - a blurred, scaled-up
 * backdrop that barely moves behind a sharp foreground - which is what gives a
 * flat archival photo the illusion of depth.
 */
export const ImageClip: React.FC<{
  visual: TimelineVisual;
  parallax?: boolean;
}> = ({ visual, parallax = false }) => {
  if (!visual.src) return null;

  const src = resolveSrc(visual.src);
  const fill: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: visual.fit,
  };

  if (!parallax) {
    return (
      <AbsoluteFill>
        <Img src={src} style={fill} />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ scale: 1.25, filter: 'blur(18px) brightness(0.55)' }}>
        <Img src={src} style={fill} />
      </AbsoluteFill>
      <AbsoluteFill style={{ scale: 0.86 }}>
        <Img
          src={src}
          style={{ ...fill, borderRadius: 6, boxShadow: '0 40px 120px rgba(0,0,0,0.65)' }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
