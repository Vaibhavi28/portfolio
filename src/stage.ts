import { coverRect, nearestLoaded, progressiveOrder } from './lib/frames';
import { clamp } from './lib/progress';

export interface FrameSet {
  /** Directory under /media holding 0001.webp … NNNN.webp. */
  dir: string;
  count: number;
}

const CONCURRENCY = 6;

/**
 * Paints a numbered image sequence onto a canvas according to scroll progress.
 * Replaces <video> scrubbing: no decoder seeks, so no stutter, and frames keep full quality.
 *
 * Bugs guarded against:
 * - Switching sets (rotate phone) mid-load: a generation counter discards stale loads.
 * - Blank canvas while frames arrive: always draws the nearest frame that has loaded.
 * - Blurry canvas on HiDPI / wrong size after resize: backing store tracks CSS size × DPR (capped at 2).
 */
export class FrameStage {
  private images: (HTMLImageElement | null)[] = [];
  private loaded = new Uint8Array(0);
  private drawn = -1;
  private target = 0;
  private generation = 0;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
  }

  /** Start (or restart) loading a set. `limit` loads only the first N frames (reduced motion). */
  use(set: FrameSet, limit = Infinity): void {
    const gen = ++this.generation;
    this.images = new Array<HTMLImageElement | null>(set.count).fill(null);
    this.loaded = new Uint8Array(set.count);
    this.drawn = -1;

    const queue = progressiveOrder(set.count).filter((i) => i < limit);
    const next = (): void => {
      if (gen !== this.generation) return;
      const i = queue.shift();
      if (i === undefined) return;
      const img = new Image();
      img.decoding = 'async';
      img.onload = (): void => {
        if (gen !== this.generation) return;
        this.images[i] = img;
        this.loaded[i] = 1;
        // Repaint if this frame is closer to where the user is than what's on screen.
        const want = Math.round(this.target * (set.count - 1));
        if (this.drawn < 0 || Math.abs(i - want) < Math.abs(this.drawn - want)) this.paint();
        next();
      };
      img.onerror = (): void => {
        next();
      };
      img.src = `${set.dir}/${String(i + 1).padStart(4, '0')}.webp`;
    };
    for (let k = 0; k < CONCURRENCY; k++) next();
  }

  /** Scroll progress 0..1 through the sequence. Cheap to call every frame. */
  set(progress: number): void {
    this.target = clamp(progress);
    this.paint();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (w === 0 || h === 0) return;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.drawn = -1; // resizing clears the canvas
    }
    this.paint();
  }

  private paint(): void {
    const count = this.images.length;
    if (count === 0) return;
    const i = nearestLoaded(this.target * (count - 1), this.loaded);
    if (i < 0 || i === this.drawn) return;
    const img = this.images[i];
    if (!img) return;
    const { width, height } = this.canvas;
    if (width === 0 || height === 0) return;
    const r = coverRect(img.naturalWidth, img.naturalHeight, width, height);
    this.ctx.imageSmoothingQuality = 'high';
    this.ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, width, height);
    this.drawn = i;
  }

  destroy(): void {
    this.generation++;
    this.images = [];
    this.loaded = new Uint8Array(0);
  }
}
