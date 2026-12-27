import { describe, expect, it } from 'vitest';
import { GREETING_LIMITS, cleanField, greetingCardPath, greetingFromQuery, greetingUrl, hasGreeting, parseGreeting } from './share';

describe('cleanField', () => {
  it('collapses whitespace and strips control / bidi characters', () => {
    expect(cleanField('  Hi\n\tthere  ', 50)).toBe('Hi there');
    expect(cleanField('a\u202eb\u0000c', 50)).toBe('a b c');
  });

  it('caps by code point, never splitting an emoji', () => {
    expect(cleanField('🎄🎄🎄', 2)).toBe('🎄🎄');
    expect(cleanField('圣诞快乐', 3)).toBe('圣诞快');
  });

  it('treats null / empty as empty', () => {
    expect(cleanField(null, 5)).toBe('');
    expect(cleanField('   ', 5)).toBe('');
  });
});

describe('parseGreeting', () => {
  it('reads and caps all three fields', () => {
    const g = parseGreeting(`?to=Mia&msg=${'x'.repeat(500)}&from=Xin`);
    expect(g.to).toBe('Mia');
    expect(g.from).toBe('Xin');
    expect(g.msg).toHaveLength(GREETING_LIMITS.msg);
    expect(hasGreeting(g)).toBe(true);
  });

  it('keeps markup as plain text (rendering escapes it)', () => {
    expect(parseGreeting('?msg=%3Cimg%20src%3Dx%3E').msg).toBe('<img src=x>');
  });

  it('is empty without parameters', () => {
    expect(hasGreeting(parseGreeting(''))).toBe(false);
  });
});

describe('greetingUrl', () => {
  it('round-trips through parseGreeting, dropping empty fields and old params', () => {
    const url = greetingUrl('https://example.com/zh/projects/christmas-tree?old=1', { to: '小美', msg: '圣诞快乐 & 新年好', from: '' });
    expect(url).not.toContain('old=');
    expect(url).not.toContain('from=');
    expect(parseGreeting(new URL(url).search)).toEqual({ to: '小美', msg: '圣诞快乐 & 新年好', from: '' });
  });
});

describe('greetingFromQuery', () => {
  it('reads Next searchParams, first value of a repeated key, with the same cleaning', () => {
    const g = greetingFromQuery({ to: ['小美', 'x'], msg: '  圣诞\n快乐 ', from: undefined, other: 'ignored' });
    expect(g).toEqual({ to: '小美', msg: '圣诞 快乐', from: '' });
  });

  it('caps lengths like the page does', () => {
    expect(greetingFromQuery({ msg: 'y'.repeat(999) }).msg).toHaveLength(GREETING_LIMITS.msg);
  });
});

describe('greetingCardPath', () => {
  it('carries locale and the non-empty fields, encoded', () => {
    const path = greetingCardPath('zh', { to: '小美 & 阿杰', msg: '', from: '鑫' });
    expect(path.startsWith('/api/og/christmas-tree?')).toBe(true);
    const q = new URL(path, 'https://x.test').searchParams;
    expect(q.get('locale')).toBe('zh');
    expect(q.get('to')).toBe('小美 & 阿杰');
    expect(q.has('msg')).toBe(false);
    expect(q.get('from')).toBe('鑫');
  });
});
