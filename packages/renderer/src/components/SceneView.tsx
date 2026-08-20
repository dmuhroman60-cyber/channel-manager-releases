import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from 'remotion';
import type { TimelineScene } from '@avp/core';
import { animationTransform } from '../animation.js';
import { VisualLayer } from '../visuals/VisualLayer.js';
import { Overlay } from './Overlay.js';

/**
 * One scene, positioned by its parent Sequence. `leadInFrames` is the crossfade
 * pre-roll: the frames this scene is drawn on top of the previous one while
 * fading in.
 */
export const SceneView: React.FC<{ scene: TimelineScene; leadInFrames: number }> = ({
  scene,
  leadInFrames,
}) => {
  const frame = useCurrentFrame();
  const fadeFrames = scene.transitionIn.durationInFrames;

  const opacity =
    fadeFrames > 0
      ? interpolate(frame, [0, fadeFrames], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1;

  const progress = interpolate(
    frame - leadInFrames,
    [0, Math.max(1, scene.durationInFrames)],
    [0, 1],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
  );

  return (
    <AbsoluteFill style={{ opacity }}>
      <AbsoluteFill style={{ transform: animationTransform(scene.animation, progress) }}>
        <VisualLayer visual={scene.visual} />
      </AbsoluteFill>

      {scene.overlays.map((overlay, index) => (
        <Sequence
          key={`${scene.id}-overlay-${index}`}
          from={overlay.startFrame - scene.startFrame + leadInFrames}
          durationInFrames={overlay.durationInFrames}
        >
          <Overlay overlay={overlay} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
