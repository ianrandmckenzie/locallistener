import { describe, it, expect } from 'vitest';
import { isBlurred } from '../../src/lib/privacy.js';

describe('isBlurred', () => {
  it('"all" always blurs, regardless of granular setting or item flag', () => {
    expect(isBlurred('all', false, false)).toBe(true);
    expect(isBlurred('all', true, true)).toBe(true);
  });

  it('"none" never blurs, regardless of granular setting or item flag', () => {
    expect(isBlurred('none', true, true)).toBe(false);
    expect(isBlurred('none', false, false)).toBe(false);
  });

  it('"selective" follows the granular setting or the item flag', () => {
    expect(isBlurred('selective', false, false)).toBe(false);
    expect(isBlurred('selective', true, false)).toBe(true);
    expect(isBlurred('selective', false, true)).toBe(true);
    expect(isBlurred('selective', true, true)).toBe(true);
  });

  it('item flag defaults to false when omitted', () => {
    expect(isBlurred('selective', true)).toBe(true);
    expect(isBlurred('selective', false)).toBe(false);
  });
});
