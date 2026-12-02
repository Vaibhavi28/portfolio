import { describe, expect, it } from 'vitest';
import { initialState, reduce, type DirectorEvent, type DirectorState } from './director';

const run = (events: DirectorEvent[], from: DirectorState = initialState) => events.reduce(reduce, from);

describe('avatar director', () => {
  it('starts idle and plays an action straight away from idle', () => {
    expect(initialState.current).toBe('idle');
    expect(run([{ type: 'request', clip: 'point' }]).current).toBe('point');
  });

  it('returns to idle after a one-shot ends', () => {
    const s = run([
      { type: 'request', clip: 'point' },
      { type: 'ended', clip: 'point' },
    ]);
    expect(s.current).toBe('idle');
    expect(s.pending).toBeNull();
  });

  it('keeps only the newest request while an action plays (fast scroll)', () => {
    const s = run([
      { type: 'request', clip: 'halfdraw' },
      { type: 'request', clip: 'point' },
      { type: 'request', clip: 'nod' },
    ]);
    expect(s.current).toBe('halfdraw');
    expect(s.pending).toBe('nod');
    const after = reduce(s, { type: 'ended', clip: 'halfdraw' });
    expect(after.current).toBe('nod');
    expect(after.pending).toBeNull();
  });

  it('drops a pending action when the user scrolls back to an idle section', () => {
    const s = run([
      { type: 'request', clip: 'halfdraw' },
      { type: 'request', clip: 'point' },
      { type: 'request', clip: 'idle' },
      { type: 'ended', clip: 'halfdraw' },
    ]);
    expect(s.current).toBe('idle');
  });

  it('does not restart the clip already playing', () => {
    const s = run([{ type: 'request', clip: 'point' }]);
    expect(reduce(s, { type: 'request', clip: 'point' })).toBe(s);
  });

  it('ignores stale ended events', () => {
    const s = run([{ type: 'request', clip: 'point' }]);
    expect(reduce(s, { type: 'ended', clip: 'halfdraw' })).toBe(s);
    expect(reduce(initialState, { type: 'ended', clip: 'idle' })).toBe(initialState);
  });

  it('never selects a clip that failed to load', () => {
    const s = run([
      { type: 'request', clip: 'point' },
      { type: 'failed', clip: 'point' },
    ]);
    expect(s.current).toBe('idle');
    expect(run([{ type: 'request', clip: 'point' }], s).current).toBe('idle');
  });

  it('a failing pending clip is dropped without interrupting the current one', () => {
    const s = run([
      { type: 'request', clip: 'halfdraw' },
      { type: 'request', clip: 'point' },
      { type: 'failed', clip: 'point' },
    ]);
    expect(s.current).toBe('halfdraw');
    expect(s.pending).toBeNull();
  });
});
