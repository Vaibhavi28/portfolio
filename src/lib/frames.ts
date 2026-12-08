/** Pure helpers for the frame sequence (unit-tested; no DOM). */

/**
 * Which frame to fetch next. Priority, so that playback never waits on the network:
 * 1. the frames just ahead of the viewer (they're about to be needed), then just behind;
 * 2. the final hand-off frame, then a sparse "skeleton" (every 16th frame) so a fast scroll
 *    anywhere has something close;
 * 3. everything else, front to back.
 * Returns -1 when nothing is left to request.
 */
export function nextToLoad(
  current: number,
  requested: ArrayLike<number>,
  ahead = 48,
  behind = 8,
  stride = 16,
): number {
  const n = requested.length;
  if (n === 0) return -1;
  const c = Math.min(n - 1, Math.max(0, Math.round(current)));
  for (let d = 0; d <= ahead; d++) {
    const f = c + d;
    if (f < n && !requested[f]) return f;
    if (d > 0 && d <= behind && c - d >= 0 && !requested[c - d]) return c - d;
  }
  if (!requested[n - 1]) return n - 1;
  for (let f = 0; f < n; f += stride) if (!requested[f]) return f;
  for (let f = 0; f < n; f++) if (!requested[f]) return f;
  return -1;
}

/** Index of the loaded frame closest to `target` (ties prefer the earlier frame), or -1. */
export function nearestLoaded(target: number, loaded: ArrayLike<number>): number {
  const n = loaded.length;
  if (n === 0) return -1;
  const t = Math.min(n - 1, Math.max(0, Math.round(target)));
  for (let d = 0; d < n; d++) {
    if (t - d >= 0 && loaded[t - d]) return t - d;
    if (t + d < n && loaded[t + d]) return t + d;
  }
  return -1;
}

/**
 * The two frames to show for a fractional position and how much of the second to blend in.
 * Blending only happens between two adjacent loaded frames; otherwise the nearest one is shown.
 */
export function blendPair(
  position: number,
  loaded: ArrayLike<number>,
): { a: number; b: number; mix: number } | null {
  const n = loaded.length;
  if (n === 0) return null;
  const p = Math.min(n - 1, Math.max(0, position));
  const lo = Math.floor(p);
  const hi = Math.min(n - 1, lo + 1);
  const mix = p - lo;
  if (loaded[lo] && loaded[hi] && hi !== lo && mix > 0.02 && mix < 0.98) return { a: lo, b: hi, mix };
  if (mix >= 0.98 && loaded[hi]) return { a: hi, b: hi, mix: 0 };
  // On a slow connection, hold the latest frame we have *behind* the viewer rather than
  // flashing a frame from further ahead: the film runs late instead of skipping around.
  for (let f = lo; f >= 0; f--) if (loaded[f]) return { a: f, b: f, mix: 0 };
  const only = nearestLoaded(p, loaded);
  return only < 0 ? null : { a: only, b: only, mix: 0 };
}

/** Source rectangle that makes an image "object-fit: cover" a box, centred — same as CSS. */
export function coverRect(
  imgW: number,
  imgH: number,
  boxW: number,
  boxH: number,
): { sx: number; sy: number; sw: number; sh: number } {
  const scale = Math.max(boxW / imgW, boxH / imgH);
  const sw = boxW / scale;
  const sh = boxH / scale;
  return { sx: (imgW - sw) / 2, sy: (imgH - sh) / 2, sw, sh };
}
