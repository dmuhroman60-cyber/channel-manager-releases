import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { useEditorialStyle, useScale } from '../theme.js';
import { useCardAnimation } from './animation.js';

/** The opening statement. A rule draws itself under the title as it settles. */
export const TitleCard: React.FC<{
  title: string;
  subtitle?: string;
  kicker?: string;
}> = ({ title, subtitle, kicker }) => {
  const style = useEditorialStyle();
  const px = useScale();
  const card = useCardAnimation(3);
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', padding: '8%' }}>
      <div style={{ opacity: card.opacity, translate: card.translate, textAlign: 'center' }}>
        {kicker ? (
          <div
            style={{
              fontFamily: style.fonts.body,
              fontSize: px(2.8),
              letterSpacing: '0.42em',
              textTransform: 'uppercase',
              color: style.palette.accent,
              marginBottom: px(2),
            }}
          >
            {kicker}
          </div>
        ) : null}

        <div
          style={{
            fontFamily: style.fonts.display,
            fontSize: px(9),
            fontWeight: 700,
            lineHeight: 1.08,
            color: style.palette.ink,
            textWrap: 'balance',
            textTransform: style.uppercaseTitles ? 'uppercase' : 'none',
          }}
        >
          {title}
        </div>

        <div
          style={{
            marginTop: px(2.6),
            marginLeft: 'auto',
            marginRight: 'auto',
            height: 2,
            backgroundColor: style.palette.accent,
            width: interpolate(frame, [8, 30], ['0%', '38%'], {
              easing: Easing.bezier(0.16, 1, 0.3, 1),
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        />

        {subtitle ? (
          <div
            style={{
              marginTop: px(2.2),
              fontFamily: style.fonts.body,
              fontSize: px(3),
              color: style.palette.ink,
              opacity: 0.76,
            }}
          >
            {subtitle}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
