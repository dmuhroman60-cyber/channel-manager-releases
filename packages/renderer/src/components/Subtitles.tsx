import React from 'react';
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { SubtitleCue, SubtitleStyle, Subtitles as SubtitlesData } from '@avp/core';

/**
 * Renders the subtitle track. All styling comes from `timeline.subtitles.style`,
 * so restyling is a data change - no component edits, and later a per-channel
 * preset can be swapped in without touching this file.
 */
export const SubtitleTrack: React.FC<{ subtitles: SubtitlesData }> = ({ subtitles }) => {
  return (
    <>
      {subtitles.cues.map((cue, index) => (
        <Sequence
          key={`cue-${index}`}
          from={cue.startFrame}
          durationInFrames={cue.durationInFrames}
          name={`subtitle-${index}`}
        >
          <SubtitleCueView cue={cue} style={subtitles.style} />
        </Sequence>
      ))}
    </>
  );
};

const SubtitleCueView: React.FC<{ cue: SubtitleCue; style: SubtitleStyle }> = ({ cue, style }) => {
  const frame = useCurrentFrame();
  const { height } = useVideoConfig();

  const fade = style.fadeFrames;
  const opacity =
    fade > 0
      ? interpolate(
          frame,
          [0, fade, cue.durationInFrames - fade, cue.durationInFrames],
          [0, 1, 1, 0],
          { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
        )
      : 1;

  const px = (percent: number): number => (percent / 100) * height;
  const safeArea = px(style.safeAreaPercent);

  return (
    <AbsoluteFill
      style={{
        opacity,
        alignItems: 'center',
        justifyContent: JUSTIFY[style.position],
        paddingTop: style.position === 'top' ? safeArea : 0,
        paddingBottom: style.position === 'bottom' ? safeArea : 0,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          maxWidth: `${style.maxWidthPercent}%`,
          padding: `${px(style.paddingPercent)}px ${px(style.paddingPercent * 1.6)}px`,
          background: style.backgroundColor,
          borderRadius: style.borderRadiusPx,
          color: style.color,
          fontFamily: style.fontFamily,
          fontSize: px(style.fontSizePercent),
          fontWeight: style.fontWeight,
          lineHeight: style.lineHeight,
          textAlign: 'center',
          textWrap: 'balance',
          textShadow: `0 2px 8px ${style.outlineColor}`,
          textTransform: style.uppercase ? 'uppercase' : 'none',
        }}
      >
        {cue.text}
      </div>
    </AbsoluteFill>
  );
};

const JUSTIFY: Record<SubtitleStyle['position'], React.CSSProperties['justifyContent']> = {
  top: 'flex-start',
  center: 'center',
  bottom: 'flex-end',
};
