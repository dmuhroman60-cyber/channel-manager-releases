import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { useEditorialStyle, useScale } from '../theme.js';

/** Identifies a person, the way an interview lower third does. Wipes in from the left. */
export const LowerThird: React.FC<{ title: string; subtitle?: string }> = ({
  title,
  subtitle,
}) => {
  const style = useEditorialStyle();
  const px = useScale();
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill
      style={{
        alignItems: 'flex-start',
        justifyContent: 'flex-end',
        padding: '7%',
        paddingBottom: '18%',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'stretch',
          // A left-to-right reveal, the way a broadcast strap wipes on.
          clipPath: `inset(0 ${interpolate(frame, [0, 16], [100, 0], {
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          })}% 0 0)`,
        }}
      >
        <div style={{ width: px(0.7), backgroundColor: style.palette.accent }} />
        <div
          style={{
            backgroundColor: style.palette.scrim,
            padding: `${px(1.6)}px ${px(3)}px`,
          }}
        >
          <div
            style={{
              fontFamily: style.fonts.display,
              fontSize: px(4.6),
              fontWeight: 700,
              color: style.palette.ink,
            }}
          >
            {title}
          </div>
          {subtitle ? (
            <div
              style={{
                marginTop: px(0.5),
                fontFamily: style.fonts.body,
                fontSize: px(2.4),
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: style.palette.accent,
              }}
            >
              {subtitle}
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
