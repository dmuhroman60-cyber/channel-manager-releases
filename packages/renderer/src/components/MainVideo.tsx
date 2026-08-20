import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate } from 'remotion';
import type { AudioClip, Timeline } from '@avp/core';
import { StyleProvider } from '../theme.js';
import { FilmGrain } from '../treatments/FilmGrain.js';
import { Vignette } from '../treatments/Vignette.js';
import { resolveSrc } from '../util.js';
import { SceneLayer } from './SceneLayer.js';
import { SubtitleTrack } from './Subtitles.js';
import { needsPreRoll } from '../transitions.js';

export type MainVideoProps = {
  timeline: Timeline;
};

/**
 * The only interpreter of the timeline document. It reads structured JSON and
 * lays out sequences - it makes no creative decisions of its own.
 *
 * Layer order is fixed and deliberate: shots, then the film treatment over all
 * of them so grain and vignette unify the picture, then subtitles on top so they
 * are never dimmed by a vignette.
 */
export const MainVideo: React.FC<MainVideoProps> = ({ timeline }) => {
  const style = timeline.style;

  return (
    <StyleProvider style={style}>
      <AbsoluteFill style={{ backgroundColor: style?.palette.paper ?? timeline.background }}>
        {timeline.scenes.map((scene) => {
          // Cuts that play over the outgoing scene start early and draw on top
          // of it; ones that pass through a colour do not.
          const leadIn = needsPreRoll(scene.transitionIn.type)
            ? scene.transitionIn.durationInFrames
            : 0;

          return (
            <Sequence
              key={scene.id}
              from={scene.startFrame - leadIn}
              durationInFrames={scene.durationInFrames + leadIn}
              name={scene.id}
            >
              <SceneLayer scene={scene} leadInFrames={leadIn} />
            </Sequence>
          );
        })}

        {style ? (
          <AbsoluteFill style={{ pointerEvents: 'none' }}>
            <Vignette amount={style.vignette} />
            <FilmGrain amount={style.grain} />
          </AbsoluteFill>
        ) : null}

        {timeline.subtitles ? <SubtitleTrack subtitles={timeline.subtitles} /> : null}

        {timeline.audio.map((clip, index) => (
          <Sequence
            key={`audio-${index}`}
            from={clip.startFrame}
            durationInFrames={clip.durationInFrames}
            name={`${clip.role}-${index}`}
          >
            <Audio src={resolveSrc(clip.src)} volume={volumeFor(clip)} />
          </Sequence>
        ))}
      </AbsoluteFill>
    </StyleProvider>
  );
};

/**
 * A constant volume unless the clip carries an envelope, which is how a bed gets
 * ducked under narration or a sound effect. Narration-only timelines never set
 * one, so this is inert until music and SFX exist.
 */
function volumeFor(clip: AudioClip): number | ((frame: number) => number) {
  if (clip.volumeEnvelope.length === 0) return clip.volume;

  const points = [...clip.volumeEnvelope].sort((a, b) => a.frame - b.frame);

  return (frame: number) =>
    interpolate(
      frame,
      points.map((point) => point.frame),
      points.map((point) => point.volume),
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
    );
}
