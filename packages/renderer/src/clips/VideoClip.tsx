import React from 'react';
import { AbsoluteFill, Loop, OffthreadVideo, useVideoConfig } from 'remotion';
import type { TimelineVisual } from '@avp/core';
import { resolveSrc } from '../util.js';

/**
 * A stock clip. Shorter sources loop rather than freezing on their last frame,
 * and `speed` covers the slow-motion beats an editor reaches for on an emphasis.
 */
export const VideoClip: React.FC<{
  visual: TimelineVisual;
  speed?: number;
}> = ({ visual, speed = 1 }) => {
  const { fps } = useVideoConfig();

  if (!visual.src) return null;

  const video = (
    <OffthreadVideo
      src={resolveSrc(visual.src)}
      style={{ width: '100%', height: '100%', objectFit: visual.fit }}
      playbackRate={speed}
      muted
    />
  );

  if (!visual.sourceDurationSec) return <AbsoluteFill>{video}</AbsoluteFill>;

  return (
    <AbsoluteFill>
      <Loop durationInFrames={Math.max(1, Math.round((visual.sourceDurationSec / speed) * fps))}>
        {video}
      </Loop>
    </AbsoluteFill>
  );
};
