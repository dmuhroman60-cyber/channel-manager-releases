import React from 'react';
import { AbsoluteFill } from 'remotion';
import { useEditorialStyle } from '../theme.js';

/**
 * Pushes the footage back so a graphic can sit in front of it: blurred, darkened
 * and slightly scaled up to hide the blur's soft edges. This is what stops a
 * statistic card from becoming an unreadable slab over busy video.
 */
export const BlurBackground: React.FC<{
  background: React.ReactNode;
  children: React.ReactNode;
}> = ({ background, children }) => {
  const style = useEditorialStyle();

  return (
    <AbsoluteFill style={{ backgroundColor: style.palette.paper }}>
      <AbsoluteFill style={{ scale: 1.1, filter: 'blur(14px) saturate(0.85) brightness(0.42)' }}>
        {background}
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: style.palette.scrim }} />
      {children}
    </AbsoluteFill>
  );
};
