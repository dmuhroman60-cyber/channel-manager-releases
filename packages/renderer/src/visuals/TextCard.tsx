import React from 'react';
import { AbsoluteFill } from 'remotion';

const FALLBACK_PALETTE: [string, string] = ['#16222a', '#3a6073'];

export const TextCard: React.FC<{ text?: string; palette?: [string, string] }> = ({
  text,
  palette,
}) => {
  const [from, to] = palette ?? FALLBACK_PALETTE;

  return (
    <AbsoluteFill
      style={{
        background: `linear-gradient(135deg, ${from} 0%, ${to} 100%)`,
        alignItems: 'center',
        justifyContent: 'center',
        padding: '8%',
      }}
    >
      <div
        style={{
          color: 'white',
          fontFamily: 'Inter, Helvetica, Arial, sans-serif',
          fontSize: 84,
          fontWeight: 700,
          lineHeight: 1.15,
          textAlign: 'center',
          textShadow: '0 6px 30px rgba(0,0,0,0.45)',
        }}
      >
        {text ?? ''}
      </div>
    </AbsoluteFill>
  );
};
