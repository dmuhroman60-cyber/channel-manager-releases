import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectChapterYear,
  detectComparison,
  detectGraphic,
  detectLocation,
  detectPerson,
  detectProportion,
  detectQuantity,
} from './editorial.js';
import { formatCount, parseFraction, parseSpelledNumber } from './numbers.js';

test('spelled-out numbers are resolved', () => {
  assert.deepEqual(parseSpelledNumber('forty acres'), { value: 40, text: 'forty' });
  assert.equal(parseSpelledNumber('four hundred acres')?.value, 400);
  assert.equal(parseSpelledNumber('twenty three thousand')?.value, 23_000);
  assert.equal(parseSpelledNumber('no numbers here'), null);
});

test('fractions are resolved', () => {
  assert.equal(parseFraction('a third of the harvest')?.value.toFixed(2), '0.33');
  assert.equal(parseFraction('half the country')?.value, 0.5);
  assert.equal(parseFraction('two thirds of them')?.value.toFixed(2), '0.67');
});

test('counts are formatted the way a card would show them', () => {
  assert.equal(formatCount(400), '400');
  assert.equal(formatCount(12_000), '12K');
  assert.equal(formatCount(2_400_000), '2.4M');
});

test('a percentage becomes a bar', () => {
  const cue = detectGraphic('In 1952, more than 70% of American farms had no tractor.');

  assert.equal(cue?.graphic.type, 'progress_bar');
  assert.equal(cue?.graphic.type === 'progress_bar' && cue.graphic.value, 0.7);
  assert.match(cue?.reason ?? '', /percentage/);
});

test('a spelled-out quantity becomes a statistic', () => {
  const cue = detectQuantity('one farmer could handle four hundred acres alone');

  assert.equal(cue?.graphic.type, 'statistic');
  assert.equal(cue?.graphic.type === 'statistic' && cue.graphic.value, '400');
  assert.equal(cue?.graphic.type === 'statistic' && cue.graphic.label, 'acres');
});

test('a proportion becomes a bar', () => {
  const cue = detectProportion('a third of the harvest went to keep them alive');

  assert.equal(cue?.graphic.type, 'progress_bar');
  assert.equal(cue?.graphic.type === 'progress_bar' && cue.graphic.value.toFixed(2), '0.33');
});

test('two figures set against each other become a comparison', () => {
  const cue = detectComparison('output went from forty acres to four hundred acres');

  assert.equal(cue?.graphic.type, 'comparison');
  assert.equal(cue?.graphic.type === 'comparison' && cue.graphic.left.value, '40');
  assert.equal(cue?.graphic.type === 'comparison' && cue.graphic.right.value, '400');
});

test('a named place becomes a locator', () => {
  const cue = detectLocation('a blacksmith in Iowa bolted an engine onto a thresher');

  assert.equal(cue?.graphic.type, 'location');
  assert.equal(cue?.graphic.type === 'location' && cue.graphic.place, 'Iowa');
});

test('a named person introduces a lower third', () => {
  const cue = detectPerson('the engineer Ada Lovelace described the machine');

  assert.equal(cue?.graphic.type, 'lower_third');
  assert.equal(cue?.graphic.type === 'lower_third' && cue.graphic.title, 'Ada Lovelace');
  assert.equal(cue?.graphic.type === 'lower_third' && cue.graphic.subtitle, 'engineer');
});

test('a role with no name gets no lower third', () => {
  // "Blacksmith / in the narration" is filler, not information.
  assert.equal(detectPerson('a blacksmith changed farming forever'), null);
});

test('a year opening a sentence marks a chapter', () => {
  assert.equal(detectChapterYear('By 1950, one farmer could do it alone.')?.graphic.type,
    'section_card');
  // Mid-sentence years are not chapter markers.
  assert.equal(detectChapterYear('The year 1950 was different.'), null);
});

test('narration with nothing to show gets no graphic', () => {
  assert.equal(detectGraphic('That system is still running today.'), null);
  assert.equal(detectGraphic('Horses set the limit.'), null);
});

test('every cue carries the reason it fired', () => {
  for (const line of [
    'more than 70% of farms',
    'four hundred acres alone',
    'a third of the harvest',
  ]) {
    const cue = detectGraphic(line);
    assert.ok(cue, `expected a cue for "${line}"`);
    assert.ok((cue?.reason.length ?? 0) > 10, 'the reason should be readable');
  }
});

test('a quantity card carries only the figure and its unit', () => {
  // A raw sentence fragment as a sublabel reads as debug output on screen.
  const cue = detectQuantity('one farmer could handle four hundred acres alone');

  assert.equal(cue?.graphic.type === 'statistic' && cue.graphic.sublabel, undefined);
});

test('a graphic never opens a scene', async () => {
  const { HeuristicDirectorAgent } = await import('./heuristic-director-agent.js');

  const plan = await new HeuristicDirectorAgent().plan({
    script:
      'A short opening line about machines. ' +
      'By 1950, one farmer could handle four hundred acres alone. ' +
      'Nearly 70 percent of the workforce had left the land. ' +
      'The system is still running today, larger and thinner than before.',
  });

  for (const scene of plan.scenes) {
    const first = scene.segments[0];
    if (!first?.graphic) continue;
    // The opening card is structural, not a content graphic.
    assert.equal(first.graphic.type, 'title_card', `${scene.id} opens on a graphic`);
  }
});

test('no shot outruns the style budget', async () => {
  const { HeuristicDirectorAgent } = await import('./heuristic-director-agent.js');

  const plan = await new HeuristicDirectorAgent().plan({
    script:
      'The tractor removed that ceiling almost overnight and the countryside began ' +
      'to empty out across every county in the middle of the continent.',
  });

  for (const scene of plan.scenes) {
    for (const segment of scene.segments) {
      // `historical` allows five seconds; the planner may overshoot slightly
      // before the compiler rescales, but never by a whole shot.
      assert.ok(segment.duration <= 6.5, `shot of ${segment.duration}s is too long`);
    }
  }
});
