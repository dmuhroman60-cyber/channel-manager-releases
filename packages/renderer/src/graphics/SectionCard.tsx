import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { useEditorialStyle, useScale } from '../theme.js';
import { useCardAnimation } from './animation.js';

/** A chapter marker - most often a year the narration just moved to. */
export const SectionCard: React.FC<{ title: string; index?: number }> = ({ title, index }) => {
  const style = useEditorialStyle();
  const px = useScale();
  const card = useCardAnimation(0);
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div
        style={{
          opacity: card.opacity,
          display: 'flex',
          alignItems: 'center',
          gap: px(3),
        }}
      >
        <div
          style={{
            height: 2,
            backgroundColor: style.palette.accent,
            width: interpolate(frame, [0, 22], [0, px(14)], {
              easing: Easing.bezier(0.16, 1, 0.3, 1),
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        />
        <div style={{ textAlign: 'center' }}>
          {index ? (
            <div
              style={{
                fontFamily: style.fonts.body,
                fontSize: px(2.2),
                letterSpacing: '0.4em',
                color: style.palette.accent,
                marginBottom: px(1),
              }}
            >
              {`PART ${index}`}
            </div>
          ) : null}
          <div
            style={{
              fontFamily: style.fonts.display,
              fontSize: px(11),
              fontWeight: 700,
              letterSpacing: '0.04em',
              color: style.palette.ink,
            }}
          >
            {title}
          </div>
        </div>
        <div
          style={{
            height: 2,
            backgroundColor: style.palette.accent,
            width: interpolate(frame, [0, 22], [0, px(14)], {
              easing: Easing.bezier(0.16, 1, 0.3, 1),
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
