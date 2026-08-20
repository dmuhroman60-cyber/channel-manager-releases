import React from 'react';
import { AbsoluteFill, Sequence, useCurrentFrame } from 'remotion';
import type { TimelineScene, TimelineSegment } from '@avp/core';
import { TreatmentSchema } from '@avp/core';
import { transitionStyle } from '../transitions.js';
import { Overlay } from './Overlay.js';
import { SegmentLayer } from './SegmentLayer.js';

/**
 * A scene, drawn as its list of shots.
 *
 * The scene owns the cut *into* it; each later segment owns its own cut, which
 * is normally a hard one - a punch-in that dissolves reads as a mistake.
 */
export const SceneLayer: React.FC<{
  scene: TimelineScene;
  leadInFrames: number;
}> = ({ scene, leadInFrames }) => {
  const frame = useCurrentFrame();
  const transition = transitionStyle(scene.transitionIn, frame);
  const segments = segmentsOf(scene);

  return (
    <AbsoluteFill style={transition.style}>
      {segments.map((segment, index) => {
        const from = segment.startFrame - scene.startFrame + leadInFrames;
        const inner = <SegmentLayer segment={segment} />;

        return (
          <Sequence
            key={segment.id}
            from={from}
            durationInFrames={segment.durationInFrames}
            name={segment.id}
          >
            {index === 0 ? inner : <SegmentTransition segment={segment}>{inner}</SegmentTransition>}
          </Sequence>
        );
      })}

      {scene.overlays.map((overlay, index) => (
        <Sequence
          key={`${scene.id}-overlay-${index}`}
          from={overlay.startFrame - scene.startFrame + leadInFrames}
          durationInFrames={overlay.durationInFrames}
        >
          <Overlay overlay={overlay} />
        </Sequence>
      ))}

      {transition.flash ? (
        <AbsoluteFill style={{ backgroundColor: transition.flash, pointerEvents: 'none' }} />
      ) : null}
    </AbsoluteFill>
  );
};

const SegmentTransition: React.FC<{
  segment: TimelineSegment;
  children: React.ReactNode;
}> = ({ segment, children }) => {
  const frame = useCurrentFrame();
  const transition = transitionStyle(segment.transitionIn, frame);

  return (
    <AbsoluteFill style={transition.style}>
      {children}
      {transition.flash ? (
        <AbsoluteFill style={{ backgroundColor: transition.flash, pointerEvents: 'none' }} />
      ) : null}
    </AbsoluteFill>
  );
};

/**
 * Phase-1 timelines have no segments. Rather than special-casing them through
 * the whole renderer, they are adapted into the one shot they always described.
 */
function segmentsOf(scene: TimelineScene): TimelineSegment[] {
  if (scene.segments.length > 0) return scene.segments;

  return [
    {
      id: `${scene.id}_s01`,
      startFrame: scene.startFrame,
      durationInFrames: scene.durationInFrames,
      visual: scene.visual,
      layout: 'full',
      motion: scene.animation,
      treatment: TreatmentSchema.parse({}),
      transitionIn: { type: 'none', durationInFrames: 0 },
    },
  ];
}
