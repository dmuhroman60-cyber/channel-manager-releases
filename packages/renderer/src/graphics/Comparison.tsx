import React from 'react';
import { AbsoluteFill } from 'remotion';
import { useEditorialStyle, useScale } from '../theme.js';
import { useCardAnimation, useReveal } from './animation.js';

/** Two figures the narration set against each other, with the change between them. */
export const Comparison: React.FC<{
  left: { value: string; label: string };
  right: { value: string; label: string };
  caption?: string;
}> = ({ left, right, caption }) => {
  const style = useEditorialStyle();
  const px = useScale();
  const card = useCardAnimation();
  const reveal = useReveal(0.6);

  const Side: React.FC<{ side: { value: string; label: string }; delay: number }> = ({
    side,
    delay,
  }) => (
    <div style={{ textAlign: 'center', opacity: Math.max(0, reveal * 2 - delay) }}>
      <div
        style={{
          fontFamily: style.fonts.display,
          fontSize: px(14),
          fontWeight: 700,
          lineHeight: 1,
          color: style.palette.ink,
        }}
      >
        {side.value}
      </div>
      <div
        style={{
          marginTop: px(1.2),
          fontFamily: style.fonts.body,
          fontSize: px(2.6),
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: style.palette.ink,
          opacity: 0.75,
        }}
      >
        {side.label}
      </div>
    </div>
  );

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ opacity: card.opacity, translate: card.translate, textAlign: 'center' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: px(6),
          }}
        >
          <Side side={left} delay={0} />
          <div
            style={{
              fontFamily: style.fonts.display,
              fontSize: px(7),
              color: style.palette.accent,
              scale: reveal,
            }}
          >
            →
          </div>
          <Side side={right} delay={0.6} />
        </div>

        {caption ? (
          <div
            style={{
              marginTop: px(2.4),
              fontFamily: style.fonts.body,
              fontSize: px(2.6),
              color: style.palette.ink,
              opacity: 0.7,
            }}
          >
            {caption}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
