import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { useEditorialStyle, useScale } from '../theme.js';

/**
 * A locator: a graticule, a pulsing marker and a place name.
 *
 * This is deliberately a *stylised* locator rather than real cartography. Actual
 * maps need a tile provider and a key; when one is configured this component is
 * where it goes, and nothing else has to change.
 */
export const LocationCard: React.FC<{
  place: string;
  region?: string;
  xPercent: number;
  yPercent: number;
}> = ({ place, region, xPercent, yPercent }) => {
  const style = useEditorialStyle();
  const px = useScale();
  const frame = useCurrentFrame();

  const appear = interpolate(frame, [0, 14], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // A slow, repeating ping - the one looping animation in the whole system.
  const pulse = (frame % 45) / 45;

  return (
    <AbsoluteFill style={{ opacity: appear }}>
      <svg
        viewBox="0 0 1920 1080"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <g stroke={style.palette.ink} strokeWidth={1} opacity={0.16}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((column) => (
            <line key={`v${column}`} x1={column * 240} y1={0} x2={column * 240} y2={1080} />
          ))}
          {[0, 1, 2, 3, 4].map((row) => (
            <line key={`h${row}`} x1={0} y1={row * 216} x2={1920} y2={row * 216} />
          ))}
        </g>

        <g transform={`translate(${(xPercent / 100) * 1920} ${(yPercent / 100) * 1080})`}>
          <circle
            r={20 + pulse * 90}
            fill="none"
            stroke={style.palette.accent}
            strokeWidth={3}
            opacity={(1 - pulse) * 0.8}
          />
          <circle r={12} fill={style.palette.accent} />
          <line x1={0} y1={12} x2={0} y2={120} stroke={style.palette.accent} strokeWidth={3} />
        </g>
      </svg>

      <div
        style={{
          // `top` is a percentage of height; padding would resolve against width
          // and push the label off the bottom of the frame.
          position: 'absolute',
          left: 0,
          right: 0,
          top: `${yPercent}%`,
          marginTop: px(13),
          textAlign: 'center',
        }}
      >
        <div>
          <div
            style={{
              fontFamily: style.fonts.display,
              fontSize: px(6.4),
              fontWeight: 700,
              letterSpacing: '0.02em',
              color: style.palette.ink,
            }}
          >
            {place}
          </div>
          <div
            style={{
              marginTop: px(0.8),
              fontFamily: style.fonts.body,
              fontSize: px(2.2),
              letterSpacing: '0.36em',
              textTransform: 'uppercase',
              color: style.palette.accent,
            }}
          >
            {region ?? 'location'}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
