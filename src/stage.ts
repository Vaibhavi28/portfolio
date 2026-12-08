import { blendPair, coverRect, nearestLoaded, nextToLoad } from './lib/frames';
import { clamp } from './lib/progress';

export interface FrameSet {
  /** Directory under /media holding 0001.<ext> … NNNN.<ext>. */
  dir: string;
  count: number;
}

const CONCURRENCY = 6;
/** Decoded frames kept ready around the viewer: a few behind, more ahead. */
const DECODE_BEHIND = 4;
const DECODE_AHEAD = 20;

/** Detect AVIF by decoding the set's real first frame (needed first anyway). */
function supportsAvif(dir: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = (): void => {
      resolve(img.naturalWidth > 0);
    };
    img.onerror = (): void => {
      resolve(false);
    };
    img.src = `${dir}/0001.avif`;
  });
}

/**
 * Paints a numbered image sequence onto a canvas according to scroll progress.
 *
 * - No loading screen: frames stream in, nearest-to-the-viewer first, and the closest loaded
 *   frame is shown meanwhile.
 * - Frames around the viewer are decoded ahead of time (ImageBitmap), so drawing never stalls
 *   on a decode; bitmaps outside that window are released to bound memory.
 * - Adjacent frames are cross-blended by the fractional position, so slow scrolling is fluid
 *   motion instead of a flipbook.
 * - A generation counter discards stale loads when the set changes (e.g. phone rotation).
 */
export class FrameStage {
  private images: (HTMLImageElement | null)[] = [];
  private bitmaps = new Map<number, ImageBitmap>();
  private decoding = new Set<number>();
  private requested = new Uint8Array(0);
  private loaded = new Uint8Array(0);
  private inFlight = 0;
  private limit = Infinity;
  private set: FrameSet | null = null;
  private ext = 'webp';
  private position = 0;
  /** Frame index the decode window / load queue were last aimed at. */
  private aimedAt = -1;
  private lastKey = '';
  private generation = 0;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
  }

  /** Start (or restart) streaming a set. `limit` loads only the first N frames (reduced motion). */
  use(set: FrameSet, limit = Infinity): void {
    const gen = ++this.generation;
    this.releaseBitmaps();
    this.set = set;
    this.limit = Math.min(limit, set.count);
    this.images = new Array<HTMLImageElement | null>(set.count).fill(null);
    this.requested = new Uint8Array(set.count);
    this.loaded = new Uint8Array(set.count);
    this.inFlight = 0;
    this.lastKey = '';
    this.aimedAt = -1;
    void supportsAvif(set.dir).then((avif) => {
      if (gen !== this.generation) return;
      this.ext = avif ? 'avif' : 'webp';
      this.pump(gen);
    });
  }

  private pump(gen: number): void {
    const set = this.set;
    if (!set) return;
    while (this.inFlight < CONCURRENCY) {
      const i = nextToLoad(this.position * (set.count - 1), this.requested);
      if (i < 0 || i >= this.limit) return;
      this.requested[i] = 1;
      this.inFlight++;
      this.fetchFrame(i, gen, this.ext);
    }
  }

  private fetchFrame(i: number, gen: number, ext: string): void {
    const set = this.set;
    if (!set) return;
    const img = new Image();
    img.decoding = 'async';
    const done = (): void => {
      if (gen !== this.generation) return;
      this.inFlight--;
      this.pump(gen);
    };
    img.onload = (): void => {
      if (gen !== this.generation) return;
      this.images[i] = img;
      this.loaded[i] = 1;
      this.refreshWindow();
      this.paint();
      done();
    };
    img.onerror = (): void => {
      if (gen !== this.generation) return;
      if (ext === 'avif') {
        // One bad AVIF (or a host that mislabels it): retry this frame as WebP.
        this.fetchFrame(i, gen, 'webp');
        return;
      }
      done();
    };
    img.src = `${set.dir}/${String(i + 1).padStart(4, '0')}.${ext}`;
  }

  /** Keep decoded bitmaps for the frames around the viewer; free the rest. */
  private refreshWindow(): void {
    const n = this.images.length;
    if (n === 0 || typeof createImageBitmap !== 'function') return;
    const c = Math.round(this.position * (n - 1));
    const lo = Math.max(0, c - DECODE_BEHIND);
    const hi = Math.min(n - 1, c + DECODE_AHEAD);
    for (const [i, bmp] of this.bitmaps) {
      if (i < lo || i > hi) {
        bmp.close();
        this.bitmaps.delete(i);
      }
    }
    const gen = this.generation;
    for (let i = lo; i <= hi; i++) {
      const img = this.images[i];
      if (!img || this.bitmaps.has(i) || this.decoding.has(i)) continue;
      this.decoding.add(i);
      createImageBitmap(img)
        .then((bmp) => {
          this.decoding.delete(i);
          const cc = Math.round(this.position * (n - 1));
          if (gen !== this.generation || i < cc - DECODE_BEHIND - 2 || i > cc + DECODE_AHEAD + 2) {
            bmp.close();
            return;
          }
          this.bitmaps.set(i, bmp);
        })
        .catch(() => this.decoding.delete(i));
    }
  }

  /** Scroll progress 0..1 through the sequence. Cheap to call every frame. */
  setProgress(progress: number): void {
    this.position = clamp(progress);
    // Re-aim decoding and loading whenever the viewer reaches a new frame. (Comparing with the
    // last *aim*, not the last call: slow glides move a fraction of a frame per call.)
    const frame = Math.round(this.position * Math.max(0, this.images.length - 1));
    if (frame !== this.aimedAt) {
      this.aimedAt = frame;
      this.refreshWindow();
      this.pump(this.generation);
    }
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
      this.lastKey = ''; // resizing clears the canvas
    }
    this.paint();
  }

  private hits = 0;
  private misses = 0;

  /**
   * What to draw for frame i. A pre-decoded bitmap if we have one. Otherwise the nearest
   * decoded frame behind it (a few ms late is invisible; a main-thread decode is a visible
   * hitch). The raw image is the last resort, used only before anything is decoded.
   */
  private source(i: number): ImageBitmap | HTMLImageElement | null {
    const bmp = this.bitmaps.get(i);
    if (bmp) {
      this.hits++;
      return bmp;
    }
    this.misses++;
    for (let f = i - 1; f >= i - DECODE_AHEAD && f >= 0; f--) {
      const near = this.bitmaps.get(f);
      if (near) return near;
    }
    return this.images[i] ?? null;
  }

  private draw(src: ImageBitmap | HTMLImageElement, alpha: number): void {
    const { width, height } = this.canvas;
    const iw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
    const ih = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
    const r = coverRect(iw, ih, width, height);
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(src, r.sx, r.sy, r.sw, r.sh, 0, 0, width, height);
  }

  private paint(): void {
    const n = this.images.length;
    if (n === 0 || this.canvas.width === 0) return;
    const pair = blendPair(this.position * (n - 1), this.loaded);
    if (!pair) return;
    // Quantise the blend so a page at rest stops repainting.
    const mix = Math.round(pair.mix * 32) / 32;
    const key = `${String(pair.a)}:${String(pair.b)}:${String(mix)}`;
    if (key === this.lastKey) return;
    const a = this.source(pair.a);
    if (!a) return;
    // Blend only between two frames that are both decoded and distinct.
    const bReady = pair.b !== pair.a && mix > 0 ? this.bitmaps.get(pair.b) : undefined;
    this.ctx.imageSmoothingQuality = 'high';
    this.draw(a, 1);
    if (bReady && a === this.bitmaps.get(pair.a)) this.draw(bReady, mix);
    this.ctx.globalAlpha = 1;
    this.lastKey = key;
  }

  private releaseBitmaps(): void {
    for (const bmp of this.bitmaps.values()) bmp.close();
    this.bitmaps.clear();
    this.decoding.clear();
  }

  /** Test hook: frames between where the viewer is and the nearest loaded frame. */
  debug(): { gap: number; loaded: number; hits: number; misses: number } {
    const n = this.images.length;
    const t = this.position * (n - 1);
    const i = nearestLoaded(t, this.loaded);
    let count = 0;
    for (const v of this.loaded) count += v;
    return { gap: i < 0 ? n : Math.abs(i - t), loaded: count, hits: this.hits, misses: this.misses };
  }

  destroy(): void {
    this.generation++;
    this.releaseBitmaps();
    this.images = [];
    this.loaded = new Uint8Array(0);
    this.requested = new Uint8Array(0);
    this.set = null;
  }
}
