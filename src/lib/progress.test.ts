import { describe, expect, it } from 'vitest';
import { clamp, progressToTime, ramp, sectionProgress } from './progress';

describe('sectionProgress', () => {
  it('is 0 before the section pins and 1 after it finishes', () => {
    expect(sectionProgress(100, 4000, 1000)).toBe(0);
    expect(sectionProgress(0, 4000, 1000)).toBe(0);
    expect(sectionProgress(-1500, 4000, 1000)).toBe(0.5);
    expect(sectionProgress(-3000, 4000, 1000)).toBe(1);
    expect(sectionProgress(-9000, 4000, 1000)).toBe(1);
  });
  it('never divides by zero when the section is not taller than the viewport', () => {
    expect(sectionProgress(10, 800, 1000)).toBe(0);
    expect(sectionProgress(-10, 800, 1000)).toBe(1);
    expect(sectionProgress(0, 1000, 1000)).toBe(1);
  });
});

describe('progressToTime', () => {
  it('handles missing metadata', () => {
    expect(progressToTime(0.5, NaN)).toBe(0);
    expect(progressToTime(0.5, 0)).toBe(0);
    expect(progressToTime(0.5, Infinity)).toBe(0);
  });
  it('stays clear of the final frame', () => {
    expect(progressToTime(1, 10)).toBeCloseTo(9.95);
    expect(progressToTime(2, 10)).toBeCloseTo(9.95);
    expect(progressToTime(-1, 10)).toBe(0);
  });
});

describe('clamp / ramp', () => {
  it('clamps NaN to the minimum', () => expect(clamp(NaN)).toBe(0));
  it('ramps linearly', () => {
    expect(ramp(0.1, 0.2, 0.4)).toBe(0);
    expect(ramp(0.3, 0.2, 0.4)).toBeCloseTo(0.5);
    expect(ramp(0.5, 0.2, 0.4)).toBe(1);
    expect(ramp(0.5, 0.4, 0.4)).toBe(1);
  });
});
