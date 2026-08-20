import React from 'react';
import { AbsoluteFill } from 'remotion';
import { useEditorialStyle, useScale } from '../theme.js';
import { useCardAnimation, useReveal } from './animation.js';

/**
 * A number the narration just said, made legible. The figure counts up only when
 * it is genuinely numeric - animating "400" is informative, animating "a third"
 * would be theatre.
 */
export const StatCard: React.FC<{
  value: string;
  label: string;
  sublabel?: string;
}> = ({ value, label, sublabel }) => {
  const style = useEditorialStyle();
  const px = useScale();
  const card = useCardAnimation();
  const reveal = useReveal();

  const numeric = Number(value.replace(/[^0-9.]/g, ''));
  const countable = Number.isFinite(numeric) && numeric > 0 && /^[\d.,]+$/.test(value);
  const shown = countable
    ? Math.round(numeric * reveal).toLocaleString('en-US')
    : value;

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ opacity: card.opacity, translate: card.translate, textAlign: 'center' }}>
        <div
          style={{
            fontFamily: style.fonts.display,
            fontSize: px(22),
            lineHeight: 1,
            fontWeight: 700,
            color: style.palette.accent,
            letterSpacing: '-0.02em',
          }}
        >
          {shown}
        </div>
        <div
          style={{
            marginTop: px(1.6),
            width: px(6) * reveal * 2,
            height: 3,
            marginLeft: 'auto',
            marginRight: 'auto',
            backgroundColor: style.palette.accent,
          }}
        />
        <div
          style={{
            marginTop: px(1.8),
            fontFamily: style.fonts.body,
            fontSize: px(3.4),
            fontWeight: 600,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: style.palette.ink,
          }}
        >
          {label}
        </div>
        {sublabel ? (
          <div
            style={{
              marginTop: px(0.8),
              fontFamily: style.fonts.body,
              fontSize: px(2.4),
              color: style.palette.ink,
              opacity: 0.72,
            }}
          >
            {sublabel}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
