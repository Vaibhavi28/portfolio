/** Pure helpers for the frame sequence (unit-tested; no DOM). */

/**
 * Load order that makes the sequence usable early: every 32nd frame first, then 16th, 8th…
 * so a fast scroller sees a coarse but complete animation while the gaps fill in.
 */
export function progressiveOrder(count: number): number[] {
  const order: number[] = [];
  const seen = new Uint8Array(count);
  for (let stride = 32; stride >= 1; stride = Math.floor(stride / 2)) {
    for (let i = 0; i < count; i += stride) {
      if (!seen[i]) {
        seen[i] = 1;
        order.push(i);
      }
    }
    // The final frame is what the page hands off to, so it joins the first, coarsest pass.
    if (stride === 32 && count > 0 && !seen[count - 1]) {
      seen[count - 1] = 1;
      order.push(count - 1);
    }
  }
  return order;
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
