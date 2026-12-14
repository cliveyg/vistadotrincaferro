import { describe, expect, it } from 'vitest';
import { wrapIndex } from '@/lib/gallery-nav';

describe('wrapIndex', () => {
  it('steps forward and back within the gallery', () => {
    expect(wrapIndex(1, 1, 5)).toBe(2);
    expect(wrapIndex(2, -1, 5)).toBe(1);
  });

  it('wraps from the last photo to the first and from the first to the last', () => {
    expect(wrapIndex(4, 1, 5)).toBe(0);
    expect(wrapIndex(0, -1, 5)).toBe(4);
  });
});
