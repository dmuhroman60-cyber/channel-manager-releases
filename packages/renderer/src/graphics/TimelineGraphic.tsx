import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { useEditorialStyle, useScale } from '../theme.js';
import { useCardAnimation } from './animation.js';

/**
 * Dated events on a rule, with the one under discussion marked. Documentaries
 * lean on this because it answers "where are we now?" without a sentence.
 */
export const TimelineGraphic: React.FC<{
  events: Array<{ label: string; caption?: string }>;
  activeIndex: number;
}> = ({ events, activeIndex }) => {
  const style = useEditorialStyle();
  const px = useScale();
  const card = useCardAnimation();
  const frame = useCurrentFrame();

  const draw = interpolate(frame, [4, 30], [0, 1], {
    easing: Easing.bezier(0.16, 1, 0.3, 1),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ opacity: card.opacity, translate: card.translate, width: '72%' }}>
        <div style={{ position: 'relative', height: px(0.4), marginBottom: px(3) }}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'rgba(255,255,255,0.2)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              bottom: 0,
              width: `${draw * 100}%`,
              backgroundColor: style.palette.accent,
            }}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          {events.map((event, index) => {
            const active = index === activeIndex;
            const appear = interpolate(frame, [6 + index * 5, 18 + index * 5], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });

            return (
              <div
                key={`${event.label}-${index}`}
                style={{ textAlign: 'center', opacity: appear, flex: 1 }}
              >
                <div
                  style={{
                    width: active ? px(1.6) : px(1),
                    height: active ? px(1.6) : px(1),
                    borderRadius: '50%',
                    margin: `0 auto ${px(1.2)}px`,
                    marginTop: active ? -px(4.6) : -px(4.3),
                    backgroundColor: active ? style.palette.accent : style.palette.ink,
                  }}
                />
                <div
                  style={{
                    fontFamily: style.fonts.display,
                    fontSize: active ? px(4.4) : px(3.2),
                    fontWeight: 700,
                    color: active ? style.palette.accent : style.palette.ink,
                    opacity: active ? 1 : 0.6,
                  }}
                >
                  {event.label}
                </div>
                {event.caption ? (
                  <div
                    style={{
                      marginTop: px(0.6),
                      fontFamily: style.fonts.body,
                      fontSize: px(2),
                      color: style.palette.ink,
                      opacity: active ? 0.8 : 0.45,
                    }}
                  >
                    {event.caption}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
