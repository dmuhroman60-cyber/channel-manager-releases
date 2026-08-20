import React from 'react';
import { Composition } from 'remotion';
import { MainVideo } from './components/MainVideo.js';
import { MAIN_COMPOSITION_ID } from './constants.js';
import { SAMPLE_TIMELINE } from './sample-timeline.js';

/**
 * Dimensions, fps and length all come from the timeline that is passed in as
 * input props, so one composition serves every video the platform produces.
 */
export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id={MAIN_COMPOSITION_ID}
      component={MainVideo}
      defaultProps={{ timeline: SAMPLE_TIMELINE }}
      durationInFrames={SAMPLE_TIMELINE.durationInFrames}
      fps={SAMPLE_TIMELINE.fps}
      width={SAMPLE_TIMELINE.width}
      height={SAMPLE_TIMELINE.height}
      calculateMetadata={({ props }) => ({
        durationInFrames: props.timeline.durationInFrames,
        fps: props.timeline.fps,
        width: props.timeline.width,
        height: props.timeline.height,
      })}
    />
  );
};
