import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { useEditorialStyle } from '../theme.js';

/**
 * An inset over full-frame footage: keeps the context on screen while showing
 * the detail. Reserved for narration that genuinely holds two ideas at once.
 */
export const PictureInPicture: React.FC<{
  background: React.ReactNode;
  inset: React.ReactNode;
}> = ({ background, inset }) => {
  const frame = useCurrentFrame();
  const style = useEditorialStyle();

  return (
    <AbsoluteFill>
      {background}
      <AbsoluteFill style={{ alignItems: 'flex-end', justifyContent: 'flex-start', padding: '5%' }}>
        <div
          style={{
            width: '34%',
            aspectRatio: '16 / 9',
            overflow: 'hidden',
            position: 'relative',
            borderRadius: 8,
            border: `2px solid ${style.palette.accent}`,
            boxShadow: '0 30px 80px rgba(0,0,0,0.6)',
            opacity: interpolate(frame, [0, 12], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
            scale: interpolate(frame, [0, 16], [0.92, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              output: 'perceptual-scale',
            }),
          }}
        >
          {inset}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
