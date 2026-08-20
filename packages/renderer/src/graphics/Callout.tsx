import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { useEditorialStyle, useScale } from '../theme.js';

/**
 * Points at something in the frame. The shape draws itself on rather than
 * appearing, which is what makes it read as annotation instead of decoration.
 */
export const Callout: React.FC<{
  text: string;
  shape: 'box' | 'circle' | 'arrow';
  xPercent: number;
  yPercent: number;
}> = ({ text, shape, xPercent, yPercent }) => {
  const style = useEditorialStyle();
  const px = useScale();
  const frame = useCurrentFrame();

  const draw = interpolate(frame, [0, 22], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const stroke = style.palette.accent;
  const perimeter = shape === 'circle' ? 2 * Math.PI * 120 : 4 * 260;

  return (
    <AbsoluteFill>
      <svg
        viewBox="0 0 1920 1080"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <g transform={`translate(${(xPercent / 100) * 1920} ${(yPercent / 100) * 1080})`}>
          {shape === 'circle' ? (
            <ellipse
              cx={0}
              cy={0}
              rx={150}
              ry={110}
              fill="none"
              stroke={stroke}
              strokeWidth={6}
              strokeDasharray={perimeter}
              strokeDashoffset={perimeter * (1 - draw)}
              transform="rotate(-8)"
            />
          ) : null}

          {shape === 'box' ? (
            <rect
              x={-170}
              y={-110}
              width={340}
              height={220}
              rx={6}
              fill="none"
              stroke={stroke}
              strokeWidth={6}
              strokeDasharray={perimeter}
              strokeDashoffset={perimeter * (1 - draw)}
            />
          ) : null}

          {shape === 'arrow' ? (
            <g
              stroke={stroke}
              strokeWidth={8}
              fill="none"
              strokeDasharray={400}
              strokeDashoffset={400 * (1 - draw)}
            >
              <path d="M -260 -170 L -40 -30" strokeLinecap="round" />
              <path d="M -40 -30 L -110 -46 M -40 -30 L -58 -100" strokeLinecap="round" />
            </g>
          ) : null}
        </g>
      </svg>

      <div
        style={{
          // Anchored under the annotation rather than pinned to the frame: a
          // callout that points at one thing should be labelled next to it.
          // (Percentage padding would resolve against width, not height.)
          position: 'absolute',
          left: 0,
          right: 0,
          top: `${yPercent}%`,
          marginTop: px(12),
          display: 'flex',
          justifyContent: 'center',
          opacity: interpolate(frame, [14, 26], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }),
        }}
      >
        <div
          style={{
            fontFamily: style.fonts.body,
            fontSize: px(3.2),
            fontWeight: 600,
            letterSpacing: '0.06em',
            color: style.palette.ink,
            backgroundColor: style.palette.scrim,
            padding: `${px(1)}px ${px(2)}px`,
            borderLeft: `4px solid ${stroke}`,
          }}
        >
          {text}
        </div>
      </div>
    </AbsoluteFill>
  );
};
