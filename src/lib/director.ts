import type { AvatarClip } from '../content';

/**
 * Pure state machine deciding which avatar clip is on screen. No DOM, fully unit-tested.
 *
 * - `idle` loops forever and is the resting state.
 * - Any other clip is a one-shot action: it plays once, then we return to idle.
 * - While an action plays, a new request replaces any pending one (latest wins), so fast
 *   scrolling never builds a queue of stale gestures.
 * - Requesting the clip that is already playing is ignored (no restart flicker).
 */
export type DirectorEvent =
  | { type: 'request'; clip: AvatarClip }
  | { type: 'ended'; clip: AvatarClip }
  | { type: 'failed'; clip: AvatarClip };

export interface DirectorState {
  current: AvatarClip;
  pending: AvatarClip | null;
  /** Clips that failed to load; never selected again. */
  broken: ReadonlySet<AvatarClip>;
}

export const initialState: DirectorState = { current: 'idle', pending: null, broken: new Set() };

export function isLoop(clip: AvatarClip): boolean {
  return clip === 'idle';
}

export function reduce(state: DirectorState, event: DirectorEvent): DirectorState {
  switch (event.type) {
    case 'request': {
      const clip = state.broken.has(event.clip) ? 'idle' : event.clip;
      if (clip === state.current) return state.pending === null ? state : { ...state, pending: null };
      if (isLoop(state.current)) return { ...state, current: clip, pending: null };
      // An action is mid-play: remember only the newest request.
      return { ...state, pending: clip === 'idle' ? null : clip };
    }
    case 'ended': {
      if (event.clip !== state.current || isLoop(state.current)) return state;
      return { ...state, current: state.pending ?? 'idle', pending: null };
    }
    case 'failed': {
      const broken = new Set(state.broken);
      broken.add(event.clip);
      if (event.clip === 'idle') return { ...state, broken };
      const next = event.clip === state.current ? (state.pending ?? 'idle') : state.current;
      const pending =
        state.pending === event.clip ? null : event.clip === state.current ? null : state.pending;
      return { current: broken.has(next) ? 'idle' : next, pending, broken };
    }
  }
}
