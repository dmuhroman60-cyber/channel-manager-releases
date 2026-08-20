import type { EditorialStyleId, ResolvedStyle } from '../schema/editorial.js';

/**
 * A style is a set of defaults, not a set of effects. It nudges pacing, palette
 * and typography; the Director still decides shot by shot what happens. One knob
 * (`motionScale`) calms or energises an entire video.
 */

const SERIF =
  "Charter, 'Bitstream Charter', Georgia, 'Liberation Serif', 'Times New Roman', serif";
const SANS =
  "Inter, 'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', 'DejaVu Sans', sans-serif";
const CONDENSED =
  "'Archivo Narrow', 'Arial Narrow', 'Liberation Sans Narrow', " + SANS;

export const EDITORIAL_STYLES: Record<EditorialStyleId, ResolvedStyle> = {
  /** The project default: warm archival palette, slow camera, visible grain. */
  historical: {
    id: 'historical',
    palette: {
      ink: '#f4ece1',
      paper: '#120f0c',
      accent: '#d9a441',
      accentSoft: 'rgba(217, 164, 65, 0.22)',
      scrim: 'rgba(12, 10, 8, 0.66)',
    },
    fonts: { display: SERIF, body: SANS },
    motionScale: 0.9,
    grain: 0.16,
    vignette: 0.45,
    defaultTransition: 'crossfade',
    defaultTransitionSec: 0.6,
    maxShotSec: 5,
    uppercaseTitles: false,
  },

  documentary: {
    id: 'documentary',
    palette: {
      ink: '#ffffff',
      paper: '#0d1114',
      accent: '#e0b252',
      accentSoft: 'rgba(224, 178, 82, 0.2)',
      scrim: 'rgba(8, 11, 13, 0.62)',
    },
    fonts: { display: SANS, body: SANS },
    motionScale: 1,
    grain: 0.08,
    vignette: 0.35,
    defaultTransition: 'crossfade',
    defaultTransitionSec: 0.5,
    maxShotSec: 5,
    uppercaseTitles: false,
  },

  cinematic: {
    id: 'cinematic',
    palette: {
      ink: '#f2f5f7',
      paper: '#07090c',
      accent: '#7fb2d9',
      accentSoft: 'rgba(127, 178, 217, 0.18)',
      scrim: 'rgba(5, 7, 10, 0.7)',
    },
    fonts: { display: SERIF, body: SANS },
    motionScale: 0.75,
    grain: 0.1,
    vignette: 0.55,
    defaultTransition: 'fade_to_black',
    defaultTransitionSec: 0.8,
    maxShotSec: 6,
    uppercaseTitles: true,
  },

  energetic: {
    id: 'energetic',
    palette: {
      ink: '#ffffff',
      paper: '#101014',
      accent: '#ff5b4a',
      accentSoft: 'rgba(255, 91, 74, 0.22)',
      scrim: 'rgba(16, 16, 20, 0.6)',
    },
    fonts: { display: CONDENSED, body: SANS },
    motionScale: 1.5,
    grain: 0,
    vignette: 0.2,
    defaultTransition: 'whip_pan',
    defaultTransitionSec: 0.25,
    maxShotSec: 3,
    uppercaseTitles: true,
  },

  educational: {
    id: 'educational',
    palette: {
      ink: '#12181d',
      paper: '#f7f5f0',
      accent: '#2f6f8f',
      accentSoft: 'rgba(47, 111, 143, 0.16)',
      scrim: 'rgba(247, 245, 240, 0.86)',
    },
    fonts: { display: SANS, body: SANS },
    motionScale: 0.7,
    grain: 0,
    vignette: 0.12,
    defaultTransition: 'crossfade',
    defaultTransitionSec: 0.4,
    maxShotSec: 6,
    uppercaseTitles: false,
  },

  news: {
    id: 'news',
    palette: {
      ink: '#ffffff',
      paper: '#0a1730',
      accent: '#c8102e',
      accentSoft: 'rgba(200, 16, 46, 0.2)',
      scrim: 'rgba(10, 23, 48, 0.78)',
    },
    fonts: { display: CONDENSED, body: SANS },
    motionScale: 0.85,
    grain: 0,
    vignette: 0.18,
    defaultTransition: 'wipe_left',
    defaultTransitionSec: 0.35,
    maxShotSec: 4,
    uppercaseTitles: true,
  },

  minimal: {
    id: 'minimal',
    palette: {
      ink: '#111111',
      paper: '#fafafa',
      accent: '#111111',
      accentSoft: 'rgba(17, 17, 17, 0.08)',
      scrim: 'rgba(250, 250, 250, 0.88)',
    },
    fonts: { display: SANS, body: SANS },
    motionScale: 0.5,
    grain: 0,
    vignette: 0,
    defaultTransition: 'crossfade',
    defaultTransitionSec: 0.5,
    maxShotSec: 7,
    uppercaseTitles: false,
  },
};

/** The brief for this project: historical documentary, cinematic YouTube. */
export const DEFAULT_STYLE_ID: EditorialStyleId = 'historical';

export function resolveStyle(id: EditorialStyleId = DEFAULT_STYLE_ID): ResolvedStyle {
  return EDITORIAL_STYLES[id];
}
