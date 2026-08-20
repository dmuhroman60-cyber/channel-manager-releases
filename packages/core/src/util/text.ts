/** Average narration pace in words per second. Used only when we have no real audio. */
export const WORDS_PER_SECOND = 2.6;

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Rough duration estimate for a piece of narration, in seconds. */
export function estimateSpeechDuration(text: string): number {
  return Math.max(1.5, countWords(text) / WORDS_PER_SECOND);
}

/** Splits prose into sentences without dragging in an NLP dependency. */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'for', 'with',
  'is', 'are', 'was', 'were', 'be', 'been', 'it', 'its', 'this', 'that', 'these',
  'those', 'as', 'by', 'from', 'they', 'them', 'their', 'we', 'our', 'you', 'your',
  'he', 'she', 'his', 'her', 'not', 'no', 'so', 'than', 'then', 'there', 'here',
  'what', 'which', 'who', 'when', 'where', 'how', 'why', 'can', 'will', 'would',
  'could', 'should', 'has', 'have', 'had', 'do', 'does', 'did', 'if', 'into',
]);

/** Content words of a sentence, most useful for building a stock search query. */
export function keywords(text: string, limit = 5): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.toLowerCase().split(/[^a-z0-9']+/)) {
    const word = raw.replace(/'s$/, '');
    if (word.length < 3 || STOP_WORDS.has(word) || seen.has(word)) continue;
    seen.add(word);
    out.push(word);
    if (out.length >= limit) break;
  }
  return out;
}

export function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

/**
 * Spreads a known clip duration across its words, weighted by word length.
 * Used when a TTS provider reports no word-level timings: the cue boundaries are
 * still anchored to the real audio length, only the split inside it is estimated.
 */
export function estimateWordTimings(
  text: string,
  durationSec: number,
): Array<{ word: string; startSec: number; endSec: number }> {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || durationSec <= 0) return [];

  // A short word still takes time to say, hence the constant term.
  const weights = words.map((word) => word.length + 2);
  const total = weights.reduce((sum, weight) => sum + weight, 0);

  let cursor = 0;
  return words.map((word, index) => {
    const startSec = cursor;
    cursor += (weights[index]! / total) * durationSec;
    return { word, startSec, endSec: index === words.length - 1 ? durationSec : cursor };
  });
}
