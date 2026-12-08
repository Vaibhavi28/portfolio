import { describe, expect, it } from 'vitest';
import { blendPair, coverRect, nearestLoaded, nextToLoad } from './frames';

function fill(n: number, ...idx: number[]): Uint8Array {
  const a = new Uint8Array(n);
  for (const i of idx) a[i] = 1;
  return a;
}

describe('nextToLoad', () => {
  it('starts with the frames right in front of the viewer', () => {
    const req = new Uint8Array(434);
    const order: number[] = [];
    for (let k = 0; k < 5; k++) {
      const i = nextToLoad(0, req);
      req[i] = 1;
      order.push(i);
    }
    expect(order).toEqual([0, 1, 2, 3, 4]);
  });

  it('re-aims at a new scroll position, ahead first then a little behind', () => {
    const req = fill(434, 200);
    expect(nextToLoad(200, req)).toBe(201);
    req[201] = 1;
    expect(nextToLoad(200, req)).toBe(199);
  });

  it('after the window: hand-off frame, then skeleton, then the rest', () => {
    const req = new Uint8Array(100);
    for (let i = 0; i <= 48; i++) req[i] = 1;
    expect(nextToLoad(0, req)).toBe(99);
    req[99] = 1;
    expect(nextToLoad(0, req)).toBe(64);
  });

  it('requests every frame exactly once, then reports done', () => {
    const req = new Uint8Array(57);
    const seen = new Set<number>();
    for (;;) {
      const i = nextToLoad(10, req);
      if (i < 0) break;
      expect(seen.has(i)).toBe(false);
      seen.add(i);
      req[i] = 1;
    }
    expect(seen.size).toBe(57);
    expect(nextToLoad(0, new Uint8Array(0))).toBe(-1);
  });
});

describe('nearestLoaded', () => {
  it('finds the closest loaded frame, clamped to range', () => {
    const loaded = fill(10, 0, 4, 9);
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

describe('blendPair', () => {
  it('blends two adjacent loaded frames by the fractional position', () => {
    const p = blendPair(4.25, fill(10, 4, 5));
    expect(p).toEqual({ a: 4, b: 5, mix: 0.25 });
  });
  it('holds the latest frame behind the viewer when the neighbour is missing', () => {
    expect(blendPair(4.6, fill(10, 4))).toEqual({ a: 4, b: 4, mix: 0 });
    // frame 8 (ahead) is loaded but we hold 2 (behind) instead of jumping forward
    expect(blendPair(6.3, fill(10, 2, 8))).toEqual({ a: 2, b: 2, mix: 0 });
  });
  it('uses a frame ahead only when nothing behind has loaded', () => {
    expect(blendPair(1, fill(10, 5))).toEqual({ a: 5, b: 5, mix: 0 });
  });
  it('does not blend at whole frames or past the end', () => {
    expect(blendPair(4, fill(10, 4, 5))).toEqual({ a: 4, b: 4, mix: 0 });
    expect(blendPair(12, fill(10, 9))).toEqual({ a: 9, b: 9, mix: 0 });
    expect(blendPair(1, new Uint8Array(10))).toBeNull();
    expect(blendPair(4.99, fill(10, 4, 5))).toEqual({ a: 5, b: 5, mix: 0 });
  });
});

describe('coverRect', () => {
  it('crops the sides of a wide image in a tall box, centred', () => {
    const r = coverRect(1920, 1080, 390, 844);
    expect(r.sh).toBeCloseTo(1080);
    expect(r.sw).toBeCloseTo((390 / 844) * 1080);
    expect(r.sx).toBeCloseTo((1920 - r.sw) / 2);
    expect(r.sy).toBeCloseTo(0);
  });
  it('is the identity when aspect ratios match', () => {
    expect(coverRect(1920, 1080, 3840, 2160)).toEqual({ sx: 0, sy: 0, sw: 1920, sh: 1080 });
  });
});
