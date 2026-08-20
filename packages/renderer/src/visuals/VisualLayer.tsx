import React from 'react';
import { AbsoluteFill, Img, OffthreadVideo } from 'remotion';
import type { TimelineVisual } from '@avp/core';
import { resolveSrc } from '../util.js';
import { TextCard } from './TextCard.js';

/** Renders one scene's resolved asset. New visual kinds are added here only. */
export const VisualLayer: React.FC<{ visual: TimelineVisual }> = ({ visual }) => {
  const fill: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: visual.fit,
  };

  if (visual.kind === 'video' && visual.src) {
    return (
      <AbsoluteFill>
        <OffthreadVideo src={resolveSrc(visual.src)} style={fill} muted />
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
