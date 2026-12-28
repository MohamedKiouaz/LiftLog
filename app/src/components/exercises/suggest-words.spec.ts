import { describe, expect, it } from 'vitest';
import { buildVocabulary, completeWord, suggestWords } from '@/components/exercises/suggest-words';

const vocabulary = buildVocabulary(
  ['Incline Bench Press', 'Incline Dumbbell Curl', 'Cable Pullover', 'Développé Couché'],
  [
    { name: 'Lat Pulldown', count: 9 },
    { name: 'Chest press', count: 4 },
    { name: 'Pure Kraft Leg Curl', count: 1 },
  ],
);

describe('suggestWords', () => {
  it.each([
    ['tech', ['Technogym']],
    ['Technogym inc', ['Incline']],
    ['Hammer ', ['Strength']],
    ['devel', ['Développé']],
    ['zzz', []],
  ])('completes "%s"', (text, expected) => {
    expect(suggestWords(text, vocabulary)).toEqual(expected);
  });

  it('puts the words of performed exercises first', () => {
    expect(suggestWords('Pul', vocabulary)).toEqual(['Pulldown', 'Pullover']);
  });

  it('writes a word as the exercise list does', () => {
    expect(suggestWords('Chest ', vocabulary)).toEqual(['Press']);
  });

  it('puts the words that usually follow first', () => {
    expect(suggestWords('Bench P', vocabulary)[0]).toBe('Press');
    expect(suggestWords('Incline ', vocabulary)).toEqual(['Bench', 'Dumbbell']);
  });

  it('leaves out small words', () => {
    const curls = buildVocabulary(['Curl With Bands', 'Curl to Press'], []);
    expect(suggestWords('Curl ', curls)).toEqual(['Bands', 'Press']);
  });

  it('starts over after a word that nothing follows', () => {
    expect(suggestWords('Technogym ', vocabulary)).toEqual(['Lat', 'Chest', 'Pure']);
    expect(suggestWords('', vocabulary)).toEqual(['Lat', 'Chest', 'Pure']);
  });

  it('leaves out words that were already typed', () => {
    expect(suggestWords('Pulldown Lat ', vocabulary)).toEqual([]);
    expect(suggestWords('Press Pr', vocabulary)).not.toContain('Press');
  });
});

describe('completeWord', () => {
  it.each([
    ['Technogym inc', 'Technogym Incline '],
    ['inc', 'Incline '],
    ['Technogym ', 'Technogym Incline '],
  ])('completes "%s"', (text, expected) => {
    expect(completeWord(text, 'Incline')).toBe(expected);
  });
});
