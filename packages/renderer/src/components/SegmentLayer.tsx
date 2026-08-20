import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { TimelineSegment } from '@avp/core';
import { Clip } from '../clips/Clip.js';
import { Graphic } from '../graphics/Graphic.js';
import { BlurBackground } from '../layouts/BlurBackground.js';
import { PictureInPicture } from '../layouts/PictureInPicture.js';
import { SplitScreen } from '../layouts/SplitScreen.js';
import { KenBurns } from '../motion/KenBurns.js';
import { FilmGrain } from '../treatments/FilmGrain.js';
import { Vignette } from '../treatments/Vignette.js';

/**
 * One shot. This is the level the phase-1 renderer never had: a scene is now a
 * list of these, so "one narration scene equals one visual" is no longer true.
 *
 * It reads the segment and draws it. Every decision - which visual, how long,
 * which move, whether a graphic appears - was already made by the compiler.
 */
export const SegmentLayer: React.FC<{ segment: TimelineSegment }> = ({ segment }) => {
  const primary = (
    <KenBurns
      motion={segment.motion}
      durationInFrames={segment.durationInFrames}
      shake={segment.treatment.shake}
      seed={segment.id}
    >
      <Clip
        visual={segment.visual}
        parallax={segment.motion.type === 'parallax'}
        speed={segment.treatment.speed}
      />
    </KenBurns>
  );

  const secondary = segment.secondaryVisual ? (
    <KenBurns motion={segment.motion} durationInFrames={segment.durationInFrames}>
      <Clip visual={segment.secondaryVisual} speed={segment.treatment.speed} />
    </KenBurns>
  ) : null;

  const graphic = segment.graphic ? <Graphic graphic={segment.graphic} /> : null;

  return (
    <AbsoluteFill>
      {renderLayout(segment, primary, secondary, graphic)}

      {segment.treatment.grain > 0 ? <FilmGrain amount={segment.treatment.grain} /> : null}
      {segment.treatment.vignette > 0 ? <Vignette amount={segment.treatment.vignette} /> : null}
    </AbsoluteFill>
  );
};

function renderLayout(
  segment: TimelineSegment,
  primary: React.ReactNode,
  secondary: React.ReactNode,
  graphic: React.ReactNode,
): React.ReactNode {
  switch (segment.layout) {
    case 'split_screen':
      return (
        <AbsoluteFill>
          <SplitScreen left={primary} right={secondary ?? primary} />
          {graphic}
        </AbsoluteFill>
      );

    case 'picture_in_picture':
      return (
        <AbsoluteFill>
          <PictureInPicture background={primary} inset={secondary ?? primary} />
          {graphic}
        </AbsoluteFill>
      );

    case 'blur_background':
      return <BlurBackground background={primary}>{graphic}</BlurBackground>;

    case 'full':
    default:
      return (
        <AbsoluteFill>
          {primary}
          {graphic}
        </AbsoluteFill>
      );
  }
}
