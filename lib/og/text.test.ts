import { describe, expect, it } from 'vitest';
import { ogSafe, titleSize } from './text';

const covered = new Set(Array.from('abc 圣诞快乐小美，!'));

describe('ogSafe', () => {
  it('drops characters the fonts cannot draw (emoji, rare glyphs) so next/og never fetches them remotely', () => {
    expect(ogSafe('圣诞快乐🎄，小美!', covered)).toBe('圣诞快乐，小美!');
    expect(ogSafe('a𠮷b', covered)).toBe('ab');
  });

  it('turns any whitespace into single spaces and trims', () => {
    expect(ogSafe('  a\n\tb   c ', covered)).toBe('a b c');
  });

  it('returns empty when nothing is drawable', () => {
    expect(ogSafe('🎅🎁', covered)).toBe('');
  });
});

describe('titleSize', () => {
  it('is largest for short titles and shrinks to a floor', () => {
    expect(titleSize('Blog')).toBe(64);
    expect(titleSize('x'.repeat(200))).toBe(40);
  });

  it('counts CJK as double width', () => {
    expect(titleSize('圣'.repeat(20))).toBeLessThan(titleSize('a'.repeat(20)));
  });
});
