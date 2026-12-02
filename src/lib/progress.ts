export function clamp(value: number, min = 0, max = 1): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Scroll progress (0..1) through a tall section whose content is pinned.
 * `top` is the section's getBoundingClientRect().top, `height` its full height,
 * `viewport` the window height. 0 = section top reaches the viewport top,
 * 1 = section bottom reaches the viewport bottom.
 */
export function sectionProgress(top: number, height: number, viewport: number): number {
  const travel = height - viewport;
  if (!Number.isFinite(travel) || travel <= 0) return top <= 0 ? 1 : 0;
  return clamp(-top / travel);
}

/** Map progress to a seekable time, keeping clear of the very last frame (some browsers show black there). */
export function progressToTime(progress: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  const safeEnd = Math.max(0, duration - 0.05);
  return clamp(progress) * safeEnd;
}

/** Fade-in curve: 0 before `start`, 1 after `end`, linear between. */
export function ramp(progress: number, start: number, end: number): number {
  if (end <= start) return progress >= end ? 1 : 0;
  return clamp((progress - start) / (end - start));
}
