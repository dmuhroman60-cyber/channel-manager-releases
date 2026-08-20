import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { useEditorialStyle } from '../theme.js';

/**
 * Two frames side by side, used when the narration compares two things. The
 * halves slide in from opposite edges so the cut itself carries the comparison.
 */
export const SplitScreen: React.FC<{
  left: React.ReactNode;
  right: React.ReactNode;
}> = ({ left, right }) => {
  const frame = useCurrentFrame();
  const style = useEditorialStyle();

  return (
    <AbsoluteFill style={{ flexDirection: 'row', backgroundColor: style.palette.paper }}>
      <div
        style={{
          width: '50%',
          height: '100%',
          overflow: 'hidden',
          position: 'relative',
          translate: interpolate(frame, [0, 14], ['-6% 0%', '0% 0%'], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }),
        }}
      >
        {left}
      </div>
      <div style={{ width: 3, height: '100%', backgroundColor: style.palette.accent }} />
      <div
        style={{
          width: '50%',
          height: '100%',
          overflow: 'hidden',
          position: 'relative',
          translate: interpolate(frame, [0, 14], ['6% 0%', '0% 0%'], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }),
        }}
      >
        {right}
      </div>
    </AbsoluteFill>
  );
};
