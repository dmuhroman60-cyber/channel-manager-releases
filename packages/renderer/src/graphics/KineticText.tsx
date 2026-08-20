import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { useEditorialStyle, useScale } from '../theme.js';

/**
 * A key phrase, arriving word by word, with the words that matter picked out in
 * the accent colour. Used sparingly - it is the loudest device available, so it
 * is reserved for a line the narration itself leans on.
 */
export const KineticText: React.FC<{ text: string; emphasis: string[] }> = ({
  text,
  emphasis,
}) => {
  const style = useEditorialStyle();
  const px = useScale();
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const words = text.split(/\s+/).filter(Boolean);
  const stagger = Math.max(1, Math.round((fps * 0.55) / Math.max(1, words.length)));
  const highlighted = new Set(emphasis.map((word) => word.toLowerCase()));

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: '10%' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: `${px(0.6)}px ${px(1.4)}px`,
          opacity: interpolate(frame, [durationInFrames - 8, durationInFrames], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }),
        }}
      >
        {words.map((word, index) => {
          const strong = highlighted.has(word.toLowerCase().replace(/[^a-z']/g, ''));

          return (
            <span
              key={`${word}-${index}`}
              style={{
                fontFamily: style.fonts.display,
                fontSize: px(7),
                fontWeight: 700,
                lineHeight: 1.12,
                color: strong ? style.palette.accent : style.palette.ink,
                opacity: interpolate(frame, [index * stagger, index * stagger + 8], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                }),
                translate: interpolate(
                  frame,
                  [index * stagger, index * stagger + 10],
                  ['0% 40%', '0% 0%'],
                  {
                    easing: Easing.bezier(0.16, 1, 0.3, 1),
                    extrapolateLeft: 'clamp',
                    extrapolateRight: 'clamp',
                  },
                ),
              }}
            >
              {word}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
