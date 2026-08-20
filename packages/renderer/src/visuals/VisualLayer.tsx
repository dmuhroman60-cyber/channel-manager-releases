import React from 'react';
import { AbsoluteFill, Img, Loop, OffthreadVideo, useVideoConfig } from 'remotion';
import type { TimelineVisual } from '@avp/core';
import { resolveSrc } from '../util.js';
import { TextCard } from './TextCard.js';

/** Renders one scene's resolved asset. New visual kinds are added here only. */
export const VisualLayer: React.FC<{ visual: TimelineVisual }> = ({ visual }) => {
  const { fps } = useVideoConfig();
  const fill: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: visual.fit,
  };

  if (visual.kind === 'video' && visual.src) {
    const video = <OffthreadVideo src={resolveSrc(visual.src)} style={fill} muted />;

    // Stock clips are often shorter than the scene they fill. Looping keeps the
    // frame alive instead of freezing on the last frame.
    return (
      <AbsoluteFill>
        {visual.sourceDurationSec ? (
          <Loop durationInFrames={Math.max(1, Math.round(visual.sourceDurationSec * fps))}>
            {video}
          </Loop>
        ) : (
          video
        )}
      </AbsoluteFill>
    );
  }

  if (visual.kind === 'image' && visual.src) {
    return (
      <AbsoluteFill>
        <Img src={resolveSrc(visual.src)} style={fill} />
      </AbsoluteFill>
    );
  }

  return <TextCard text={visual.text} palette={visual.palette} />;
};
