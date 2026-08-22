import type { Graphic } from '@avp/core';
import { keywords } from '@avp/core';
import {
  formatCount,
  parseFraction,
  parseSpelledNumber,
  parseTrailingSpelledNumber,
} from './numbers.js';

/**
 * Rules that decide when a sentence has earned a motion graphic.
 *
 * These mirror the instructions given to the LLM Director, so the offline
 * heuristic path and the LLM path produce the same *kind* of video. Every rule
 * answers "what in this sentence justifies a graphic?" - nothing fires just to
 * add movement.
 */

const UNIT_NOUNS =
  'acres?|farms?|workers?|people|men|women|miles?|kilometres?|years?|hours?|days?|' +
  'dollars?|tons?|tonnes?|horses?|machines?|families|factories|households?|' +
  // Physical measurements and institutional counts, so the detector is not
  // limited to one subject domain.
  'feet|foot|inches|inch|metres?|meters?|beds?|patients?|rooms?|' +
  'nights?|weeks?|months?|pages?|volumes?';

const PLACE_STOP_WORDS = new Set([
  'the', 'a', 'an', 'that', 'this', 'these', 'those', 'his', 'her', 'their', 'its',
  'one', 'two', 'three', 'other', 'same', 'first', 'last', 'next', 'every', 'each',
]);

const ROLE_NOUNS =
  'blacksmith|farmer|engineer|inventor|scientist|historian|president|senator|' +
  'mechanic|economist|professor|journalist|author|founder|director';

export interface EditorialCue {
  graphic: Graphic;
  /** Why this fired. Written into the plan so an editor can audit the decision. */
  reason: string;
}

/** A percentage is the clearest case for a statistic card. */
export function detectPercentage(text: string): EditorialCue | null {
  const match = text.match(/\b(\d{1,3}(?:\.\d+)?)\s*(?:%|\bpercent\b)/i);
  if (!match) return null;

  return {
    graphic: {
      type: 'progress_bar',
      label: `${match[1]}%`,
      value: Math.min(1, Number(match[1]) / 100),
      caption: shortContext(text, match.index ?? 0),
    },
    reason: `narration states a percentage (${match[0]})`,
  };
}

/** "four hundred acres", "12,000 farms" - a number attached to a unit. */
export function detectQuantity(text: string): EditorialCue | null {
  const digits = text.match(new RegExp(`\\b(\\d[\\d,]*)\\s+(${UNIT_NOUNS})\\b`, 'i'));
  if (digits) {
    return {
      graphic: {
        type: 'statistic',
        value: digits[1]!.replace(/,/g, '').length > 3 ? formatCount(Number(digits[1]!.replace(/,/g, ''))) : digits[1]!,
        label: digits[2]!.toLowerCase(),
      },
      reason: `narration states a quantity (${digits[0]})`,
    };
  }

  const spelledUnit = text.match(new RegExp(`\\b([a-z\\s]+?)\\s+(${UNIT_NOUNS})\\b`, 'i'));
  if (!spelledUnit) return null;

  const parsed = parseTrailingSpelledNumber(spelledUnit[1] ?? '');
  // Years are handled as chapter markers, not as quantities.
  if (!parsed || parsed.value < 2 || parsed.value > 100_000) return null;

  return {
    graphic: {
      type: 'statistic',
      value: formatCount(parsed.value),
      label: spelledUnit[2]!.toLowerCase(),
    },
    reason: `narration states a spelled-out quantity (${parsed.text} ${spelledUnit[2]})`,
  };
}

/** "a third of the harvest" is a proportion, so it gets a bar rather than a number. */
export function detectProportion(text: string): EditorialCue | null {
  const fraction = parseFraction(text);
  if (!fraction) return null;

  const of = text.toLowerCase().match(/\b(?:a|one|two|three)?\s*\w+\s+of\s+(?:the\s+)?(\w+)/);

  return {
    graphic: {
      type: 'progress_bar',
      label: fraction.text.replace(/^a /, ''),
      value: fraction.value,
      ...(of?.[1] ? { caption: `of the ${of[1]}` } : {}),
    },
    reason: `narration states a proportion (${fraction.text})`,
  };
}

/** "replaced three workers", "from forty acres to four hundred". */
export function detectComparison(text: string): EditorialCue | null {
  const range = text.match(
    new RegExp(`from\\s+([\\w\\s]+?)\\s+to\\s+([\\w\\s]+)`, 'i'),
  );
  if (!range) return null;

  const before = parseSpelledNumber(range[1] ?? '') ?? numericOf(range[1] ?? '');
  const after = parseSpelledNumber(range[2] ?? '') ?? numericOf(range[2] ?? '');
  if (!before || !after) return null;

  const unit = (range[0].match(new RegExp(`\\b(${UNIT_NOUNS})\\b`, 'i'))?.[1] ?? '').toLowerCase();

  return {
    graphic: {
      type: 'comparison',
      left: { value: formatCount(before.value), label: unit ? `${unit} before` : 'before' },
      right: { value: formatCount(after.value), label: unit ? `${unit} after` : 'after' },
    },
    reason: `narration compares two figures (${range[0]})`,
  };
}

/** A named place is worth locating for the viewer. */
export function detectLocation(text: string): EditorialCue | null {
  const match = text.match(/\b(?:in|across|near|throughout)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
  const place = match?.[1];
  if (!place || PLACE_STOP_WORDS.has(place.toLowerCase())) return null;

  return {
    graphic: { type: 'location', place, xPercent: 50, yPercent: 45 },
    reason: `narration names a place (${place})`,
  };
}

/** A person being introduced gets a lower third, the way an interview would. */
export function detectPerson(text: string): EditorialCue | null {
  const named = text.match(/\b([A-Z][a-z]+\s+[A-Z][a-z]+)\b/);
  const role = text.match(new RegExp(`\\b(${ROLE_NOUNS})\\b`, 'i'));

  if (named && role) {
    return {
      graphic: { type: 'lower_third', title: named[1]!, subtitle: role[1]!.toLowerCase() },
      reason: `narration introduces a person (${named[1]})`,
    };
  }

  return null;
}

/** A year opening a sentence marks a chapter of the argument. */
export function detectChapterYear(text: string): EditorialCue | null {
  const match = text.match(/^\s*(?:in|by|around|before|after)\s+(1[6-9]\d{2}|20\d{2})\b/i);
  if (!match) return null;

  return {
    graphic: { type: 'section_card', title: match[1]! },
    reason: `narration opens on a year (${match[1]})`,
  };
}

/** Every year mentioned anywhere, used to build a timeline graphic. */
export function collectYears(text: string): string[] {
  return [...text.matchAll(/\b(1[6-9]\d{2}|20\d{2})\b/g)].map((match) => match[1]!);
}

/**
 * The phrase worth putting on screen when nothing else applies. Deliberately
 * conservative: a long noun phrase, not a single verb.
 */
export function pickEmphasis(text: string, limit = 3): string[] {
  return keywords(text, 12)
    .filter((word) => word.length >= 6)
    .slice(0, limit);
}

/** Ordered by how strong the editorial justification is. */
export const DETECTORS = [
  detectPercentage,
  detectProportion,
  detectComparison,
  detectQuantity,
  detectPerson,
  detectLocation,
  detectChapterYear,
] as const;

export function detectGraphic(text: string): EditorialCue | null {
  return detectAllGraphics(text)[0] ?? null;
}

/** Every graphic this sentence could justify, strongest first. */
export function detectAllGraphics(text: string): EditorialCue[] {
  const cues: EditorialCue[] = [];

  for (const detector of DETECTORS) {
    const cue = detector(text);
    if (cue && !cues.some((existing) => existing.graphic.type === cue.graphic.type)) {
      cues.push(cue);
    }
  }

  return cues;
}

/**
 * Picks between equally justified candidates so one rule cannot dominate a whole
 * video. Justification still comes first - nothing is chosen that a detector did
 * not raise - but among valid options the least-used type wins.
 */
export function chooseGraphic(
  candidates: EditorialCue[],
  usage: Map<Graphic['type'], number>,
  lastType: Graphic['type'] | null,
): EditorialCue | null {
  const eligible = candidates.filter((cue) => cue.graphic.type !== lastType);
  if (eligible.length === 0) return null;

  return [...eligible].sort((a, b) => {
    const used = (usage.get(a.graphic.type) ?? 0) - (usage.get(b.graphic.type) ?? 0);
    if (used !== 0) return used;
    return candidates.indexOf(a) - candidates.indexOf(b);
  })[0]!;
}

function numericOf(text: string): { value: number; text: string } | null {
  const match = text.match(/\d[\d,]*/);
  if (!match) return null;
  return { value: Number(match[0].replace(/,/g, '')), text: match[0] };
}

function shortContext(text: string, index: number): string {
  const after = text.slice(index).replace(/^[^\s]+\s*/, '');
  const words = after.split(/\s+/).slice(0, 5).join(' ');
  return words.replace(/[.,;:]$/, '');
}

