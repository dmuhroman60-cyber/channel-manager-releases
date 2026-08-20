import React from 'react';
import { AbsoluteFill, Audio, Sequence } from 'remotion';
import type { Timeline } from '@avp/core';
import { resolveSrc } from '../util.js';
import { SceneView } from './SceneView.js';
import { SubtitleTrack } from './Subtitles.js';

export type MainVideoProps = {
  timeline: Timeline;
};

/**
 * The only interpreter of the timeline document. It reads structured JSON and
 * lays out sequences - it makes no creative decisions of its own.
 */
export const MainVideo: React.FC<MainVideoProps> = ({ timeline }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: timeline.background }}>
      {timeline.scenes.map((scene) => {
        // Crossfades are drawn by starting the scene early and fading it in over
        // the tail of the previous one. Other transitions need no pre-roll.
        const leadIn =
          scene.transitionIn.type === 'crossfade' ? scene.transitionIn.durationInFrames : 0;

        return (
          <Sequence
            key={scene.id}
            from={scene.startFrame - leadIn}
            durationInFrames={scene.durationInFrames + leadIn}
            name={scene.id}
          >
            <SceneView scene={scene} leadInFrames={leadIn} />
          </Sequence>
        );
      })}

      {timeline.subtitles ? <SubtitleTrack subtitles={timeline.subtitles} /> : null}

      {timeline.audio.map((clip, index) => (
        <Sequence
          key={`audio-${index}`}
          from={clip.startFrame}
          durationInFrames={clip.durationInFrames}
          name={`${clip.role}-${index}`}
        >
          <Audio src={resolveSrc(clip.src)} volume={clip.volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
