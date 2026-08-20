/**
 * Scripts mix "70%" with "four hundred acres" and "a third of the harvest".
 * A statistic graphic that only fires on digits would miss most of a well-written
 * narration, so spelled-out numbers are resolved too.
 */

const UNITS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

const SCALES: Record<string, number> = { hundred: 100, thousand: 1000, million: 1_000_000 };

export const FRACTIONS: Record<string, number> = {
  half: 1 / 2,
  third: 1 / 3,
  quarter: 1 / 4,
  fourth: 1 / 4,
  fifth: 1 / 5,
  tenth: 1 / 10,
};

export interface SpelledNumber {
  value: number;
  /** The exact words that produced it, so they can be highlighted. */
  text: string;
}

/**
 * Finds the first spelled-out cardinal number in a phrase.
 * Handles "forty", "four hundred", "twenty three thousand".
 */
export function parseSpelledNumber(text: string): SpelledNumber | null {
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);

  let start = -1;
  let end = -1;
  let total = 0;
  let current = 0;
  let seen = false;

  for (const [index, word] of words.entries()) {
    const unit = UNITS[word];
    const ten = TENS[word];
    const scale = SCALES[word];

    if (unit !== undefined || ten !== undefined || scale !== undefined) {
      if (!seen) {
        start = index;
        seen = true;
      }
      end = index;

      if (unit !== undefined) current += unit;
      else if (ten !== undefined) current += ten;
      else if (scale !== undefined) {
        if (scale === 100) current = Math.max(1, current) * 100;
        else {
          total += Math.max(1, current) * scale;
          current = 0;
        }
      }
      continue;
    }

    // "and" holds a number together ("four hundred and twenty").
    if (seen && word === 'and') continue;
    if (seen) break;
  }

  if (!seen) return null;

  const value = total + current;
  if (value === 0) return null;

  return { value, text: words.slice(start, end + 1).join(' ') };
}

const NUMBER_WORDS = new Set([
  ...Object.keys(UNITS),
  ...Object.keys(TENS),
  ...Object.keys(SCALES),
  'and',
]);

/**
 * Finds the number run that ends a phrase.
 *
 * "one farmer could handle four hundred" must resolve to 400, not to the "one"
 * that happens to come first - the number the sentence is about is the one next
 * to the unit.
 */
export function parseTrailingSpelledNumber(text: string): SpelledNumber | null {
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);

  let start = words.length;
  while (start > 0 && NUMBER_WORDS.has(words[start - 1]!)) start--;
  if (start === words.length) return null;

  return parseSpelledNumber(words.slice(start).join(' '));
}

/** Finds "a third of", "half the", "two thirds". */
export function parseFraction(text: string): { value: number; text: string } | null {
  const match = text
    .toLowerCase()
    .match(/\b(?:(a|one|two|three)\s+)?(half|thirds?|quarters?|fourths?|fifths?|tenths?)\b/);
  if (!match) return null;

  const singular = (match[2] ?? '').replace(/s$/, '');
  const unit = FRACTIONS[singular];
  if (unit === undefined) return null;

  const numeratorWord = match[1];
  const numerator =
    numeratorWord && numeratorWord !== 'a' ? (UNITS[numeratorWord] ?? 1) : 1;

  const value = Math.min(1, unit * numerator);
  return { value, text: match[0] };
}

/** Formats a count the way a lower third would: 400, 12,000, 1.2M. */
export function formatCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 10_000) return `${Math.round(value / 1000)}K`;
  return value.toLocaleString('en-US');
}
