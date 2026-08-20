import React, { createContext, useContext } from 'react';
import { useVideoConfig } from 'remotion';
import type { ResolvedStyle } from '@avp/core';
import { resolveStyle } from '@avp/core';

const StyleContext = createContext<ResolvedStyle>(resolveStyle());

/**
 * The editorial style reaches every component through context rather than props.
 * Fifteen components each threading a palette would be noise, and a graphic
 * should not be able to disagree with the video it sits in.
 */
export const StyleProvider: React.FC<{
  style: ResolvedStyle | undefined;
  children: React.ReactNode;
}> = ({ style, children }) => (
  <StyleContext.Provider value={style ?? resolveStyle()}>{children}</StyleContext.Provider>
);

export function useEditorialStyle(): ResolvedStyle {
  return useContext(StyleContext);
}

/**
 * Sizes are expressed as a percentage of composition height so a layout holds at
 * 1080p, 4K or vertical without a second set of numbers.
 */
export function useScale(): (percentOfHeight: number) => number {
  const { height } = useVideoConfig();
  return (percent) => (percent / 100) * height;
}
