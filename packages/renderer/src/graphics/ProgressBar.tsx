import React from 'react';
import { AbsoluteFill } from 'remotion';
import { useEditorialStyle, useScale } from '../theme.js';
import { useCardAnimation, useReveal } from './animation.js';

/**
 * A proportion, shown rather than stated. "A third of the harvest" lands harder
 * as a bar that fills to a third than as the words on screen.
 */
export const ProgressBar: React.FC<{
  label: string;
  value: number;
  caption?: string;
}> = ({ label, value, caption }) => {
  const style = useEditorialStyle();
  const px = useScale();
  const card = useCardAnimation();
  const reveal = useReveal(1);

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ opacity: card.opacity, translate: card.translate, width: '58%' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            fontFamily: style.fonts.body,
            color: style.palette.ink,
          }}
        >
          <span
            style={{
              fontSize: px(3.2),
              fontWeight: 600,
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
            }}
          >
            {label}
          </span>
          <span
            style={{
              fontFamily: style.fonts.display,
              fontSize: px(6),
              fontWeight: 700,
              color: style.palette.accent,
            }}
          >
            {Math.round(value * reveal * 100)}%
          </span>
        </div>

        <div
          style={{
            marginTop: px(1.4),
            height: px(1.5),
            width: '100%',
            backgroundColor: 'rgba(255,255,255,0.14)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${value * reveal * 100}%`,
              backgroundColor: style.palette.accent,
            }}
          />
        </div>

        {caption ? (
          <div
            style={{
              marginTop: px(1.2),
              fontFamily: style.fonts.body,
              fontSize: px(2.4),
              color: style.palette.ink,
              opacity: 0.72,
            }}
          >
            {caption}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
