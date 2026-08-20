import React from 'react';
import type { TimelineVisual } from '@avp/core';
import { AnimatedBackground } from './AnimatedBackground.js';
import { ImageClip } from './ImageClip.js';
import { VideoClip } from './VideoClip.js';

/** The one place that maps a resolved visual onto a clip component. */
export const Clip: React.FC<{
  visual: TimelineVisual;
  parallax?: boolean;
  speed?: number;
}> = ({ visual, parallax, speed }) => {
  if (visual.kind === 'video' && visual.src) {
    return <VideoClip visual={visual} speed={speed} />;
  }

  if (visual.kind === 'image' && visual.src) {
    return <ImageClip visual={visual} parallax={parallax} />;
  }

  return <AnimatedBackground palette={visual.palette} />;
};
