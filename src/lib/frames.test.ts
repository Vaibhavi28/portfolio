import { describe, expect, it } from 'vitest';
import { coverRect, nearestLoaded, progressiveOrder } from './frames';

describe('progressiveOrder', () => {
  it('lists every frame exactly once, coarse frames first', () => {
    const order = progressiveOrder(434);
    expect(order).toHaveLength(434);
    expect(new Set(order).size).toBe(434);
    expect(order.slice(0, 3)).toEqual([0, 32, 64]);
    // The final (hand-off) frame is loaded in the first pass.
    expect(order.indexOf(433)).toBeLessThan(20);
  });
  it('handles tiny and empty sets', () => {
    expect(progressiveOrder(0)).toEqual([]);
    expect(progressiveOrder(1)).toEqual([0]);
    expect(progressiveOrder(3).sort()).toEqual([0, 1, 2]);
  });
});

describe('nearestLoaded', () => {
  it('finds the closest loaded frame, clamped to range', () => {
    const loaded = Uint8Array.from([1, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    expect(nearestLoaded(0, loaded)).toBe(0);
    expect(nearestLoaded(3, loaded)).toBe(4);
    expect(nearestLoaded(2, loaded)).toBe(0); // tie prefers earlier
    expect(nearestLoaded(7.6, loaded)).toBe(9);
    expect(nearestLoaded(-5, loaded)).toBe(0);
    expect(nearestLoaded(50, loaded)).toBe(9);
  });
  it('returns -1 when nothing has loaded', () => {
    expect(nearestLoaded(3, new Uint8Array(10))).toBe(-1);
    expect(nearestLoaded(0, new Uint8Array(0))).toBe(-1);
  });
});

describe('coverRect', () => {
  it('crops the sides of a wide image in a tall box, centred', () => {
    const r = coverRect(1280, 720, 390, 844);
    expect(r.sh).toBeCloseTo(720);
    expect(r.sw).toBeCloseTo((390 / 844) * 720);
    expect(r.sx).toBeCloseTo((1280 - r.sw) / 2);
    expect(r.sy).toBeCloseTo(0);
  });
  it('is the identity when aspect ratios match', () => {
    expect(coverRect(1280, 720, 2560, 1440)).toEqual({ sx: 0, sy: 0, sw: 1280, sh: 720 });
  });
});
