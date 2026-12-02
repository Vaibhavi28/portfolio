import { describe, expect, it } from 'vitest';
import { Scrubber } from './scrub';

/** jsdom has no media pipeline, so fake the bits Scrubber reads. */
function fakeVideo(duration = 10) {
  const v = document.createElement('video');
  let t = 0;
  let ready = 0;
  const seeks: number[] = [];
  Object.defineProperties(v, {
    duration: { get: () => (ready ? duration : NaN) },
    readyState: { get: () => ready },
    currentTime: {
      get: () => t,
      set: (x: number) => {
        t = x;
        seeks.push(x);
      },
    },
    pause: { value: () => undefined },
  });
  return {
    v,
    seeks,
    loadMeta() {
      ready = 1;
      v.dispatchEvent(new Event('loadedmetadata'));
    },
    seeked() {
      v.dispatchEvent(new Event('seeked'));
    },
    empty() {
      ready = 0;
      v.dispatchEvent(new Event('emptied'));
    },
  };
}

describe('Scrubber', () => {
  it('waits for metadata, then seeks to the latest target', () => {
    const f = fakeVideo();
    const s = new Scrubber(f.v);
    s.set(0.2);
    s.set(0.5);
    expect(f.seeks).toEqual([]);
    f.loadMeta();
    expect(f.seeks).toHaveLength(1);
    expect(f.seeks[0]).toBeCloseTo(0.5 * 9.95);
  });

  it('never stacks seeks; jumps straight to the newest target after seeked', () => {
    const f = fakeVideo();
    f.loadMeta();
    const s = new Scrubber(f.v);
    s.set(0.1);
    s.set(0.2);
    s.set(0.9);
    expect(f.seeks).toHaveLength(1);
    f.seeked();
    expect(f.seeks).toHaveLength(2);
    expect(f.seeks[1]).toBeCloseTo(0.9 * 9.95);
  });

  it('recovers when the source is swapped mid-seek', () => {
    const f = fakeVideo();
    f.loadMeta();
    const s = new Scrubber(f.v);
    s.set(0.3);
    f.empty(); // no seeked will ever arrive for that seek
    s.set(0.6);
    expect(f.seeks).toHaveLength(1);
    f.loadMeta();
    expect(f.seeks).toHaveLength(2);
  });

  it('stops reacting after destroy', () => {
    const f = fakeVideo();
    const s = new Scrubber(f.v);
    s.destroy();
    f.loadMeta();
    s.set(0.5);
    expect(f.seeks).toEqual([]);
  });
});
