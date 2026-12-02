import { clamp, progressToTime } from './progress';

/**
 * Drives video.currentTime from a 0..1 progress value without flooding the decoder.
 *
 * Bugs this guards against:
 * - Issuing a new seek before the previous one finished (stutter, frozen frame on Safari):
 *   we only seek again after `seeked`, and always to the latest target.
 * - Seeking before metadata is loaded (duration NaN): targets are queued until loadedmetadata.
 * - A seek left hanging when the source is swapped (no `seeked` ever fires): reset on `emptied`.
 * - Leaking listeners when the section is torn down: destroy() removes everything.
 */
export class Scrubber {
  private target = 0;
  private seeking = false;
  private ready = false;
  private destroyed = false;
  private readonly onSeeked = (): void => {
    this.seeking = false;
    this.flush();
  };
  /** Source swapped or removed (layout flip, reduced motion): any in-flight seek is void. */
  private readonly onEmptied = (): void => {
    this.ready = false;
    this.seeking = false;
  };
  private readonly onMeta = (): void => {
    this.ready = true;
    this.flush();
  };

  constructor(private readonly video: HTMLVideoElement) {
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.pause();
    video.addEventListener('seeked', this.onSeeked);
    video.addEventListener('loadedmetadata', this.onMeta);
    video.addEventListener('emptied', this.onEmptied);
    if (video.readyState >= 1) this.ready = true;
  }

  /** Request a position (0..1). Cheap to call every animation frame. */
  set(progress: number): void {
    this.target = clamp(progress);
    this.flush();
  }

  get progress(): number {
    return this.target;
  }

  private flush(): void {
    if (this.destroyed || !this.ready || this.seeking) return;
    const time = progressToTime(this.target, this.video.duration);
    // Skip sub-frame seeks (~1/60 s) — they cost a decode and change nothing visible.
    if (Math.abs(this.video.currentTime - time) < 0.016) return;
    this.seeking = true;
    try {
      this.video.currentTime = time;
    } catch {
      this.seeking = false;
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.video.removeEventListener('seeked', this.onSeeked);
    this.video.removeEventListener('loadedmetadata', this.onMeta);
    this.video.removeEventListener('emptied', this.onEmptied);
  }
}
