import React from 'react';
import type { Graphic as GraphicData } from '@avp/core';
import { Callout } from './Callout.js';
import { Comparison } from './Comparison.js';
import { KineticText } from './KineticText.js';
import { LocationCard } from './LocationCard.js';
import { LowerThird } from './LowerThird.js';
import { ProgressBar } from './ProgressBar.js';
import { SectionCard } from './SectionCard.js';
import { StatCard } from './StatCard.js';
import { TimelineGraphic } from './TimelineGraphic.js';
import { TitleCard } from './TitleCard.js';

/**
 * Maps a graphic description onto its component. Adding a new motion graphic is
 * a case here plus a variant in the schema - the timeline compiler and the scene
 * layer never learn about it.
 */
export const Graphic: React.FC<{ graphic: GraphicData }> = ({ graphic }) => {
  switch (graphic.type) {
    case 'statistic':
      return (
        <StatCard value={graphic.value} label={graphic.label} sublabel={graphic.sublabel} />
      );
    case 'comparison':
      return (
        <Comparison left={graphic.left} right={graphic.right} caption={graphic.caption} />
      );
    case 'lower_third':
      return <LowerThird title={graphic.title} subtitle={graphic.subtitle} />;
    case 'title_card':
      return (
        <TitleCard title={graphic.title} subtitle={graphic.subtitle} kicker={graphic.kicker} />
      );
    case 'section_card':
      return <SectionCard title={graphic.title} index={graphic.index} />;
    case 'callout':
      return (
        <Callout
          text={graphic.text}
          shape={graphic.shape}
          xPercent={graphic.xPercent}
          yPercent={graphic.yPercent}
        />
      );
    case 'kinetic_text':
      return <KineticText text={graphic.text} emphasis={graphic.emphasis} />;
    case 'progress_bar':
      return (
        <ProgressBar label={graphic.label} value={graphic.value} caption={graphic.caption} />
      );
    case 'timeline':
      return <TimelineGraphic events={graphic.events} activeIndex={graphic.activeIndex} />;
    case 'location':
      return (
        <LocationCard
          place={graphic.place}
          region={graphic.region}
          xPercent={graphic.xPercent}
          yPercent={graphic.yPercent}
        />
      );
    default:
      return null;
  }
};
