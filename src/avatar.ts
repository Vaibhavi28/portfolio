import type { AvatarClip } from './content';
import { initialState, isLoop, reduce, type DirectorEvent, type DirectorState } from './lib/director';
import { media } from './media';

const CLIPS: AvatarClip[] = ['idle', 'point', 'halfdraw', 'nod'];

/**
 * Desktop-only avatar beside the resume. Each clip is its own preloaded <video>,
 * stacked and cross-faded by opacity, so switching never waits on a network fetch.
 */
export class Avatar {
  private state: DirectorState = initialState;
  private readonly videos = new Map<AvatarClip, HTMLVideoElement>();
  private loaded = false;
  private visible = false;
  private readonly cleanups: (() => void)[] = [];

  constructor(stage: HTMLElement) {
    for (const clip of CLIPS) {
      const v = document.createElement('video');
      v.className = 'avatar-clip';
      v.muted = true;
      v.playsInline = true;
      v.preload = 'none';
      v.loop = isLoop(clip);
      v.poster = media.avatar.poster;
      v.disablePictureInPicture = true;
      v.setAttribute('aria-hidden', 'true');
      v.tabIndex = -1;
      this.on(v, 'ended', () => this.dispatch({ type: 'ended', clip }));
      this.on(v, 'error', () => this.dispatch({ type: 'failed', clip }));
      this.videos.set(clip, v);
      stage.appendChild(v);
    }
    this.render(null);
  }

  /** Start fetching clips. Called when the resume is about to scroll into view. */
  load(): void {
    if (this.loaded) return;
    this.loaded = true;
    for (const [clip, v] of this.videos) {
      v.preload = 'auto';
      v.src = media.avatar[clip];
    }
    this.render(null);
  }

  request(clip: AvatarClip): void {
    this.dispatch({ type: 'request', clip });
  }

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    this.render(null);
  }

  private dispatch(event: DirectorEvent): void {
    const prev = this.state;
    this.state = reduce(prev, event);
    if (this.state.current !== prev.current) this.render(prev.current);
  }

  private render(previous: AvatarClip | null): void {
    const { current } = this.state;
    for (const [clip, v] of this.videos) {
      const active = clip === current;
      v.classList.toggle('is-active', active);
      if (!active) {
        if (!v.paused) v.pause();
        continue;
      }
      if (!this.loaded || !this.visible) {
        if (!v.paused) v.pause();
        continue;
      }
      if (clip !== previous && !isLoop(clip)) v.currentTime = 0;
      v.play().catch(() => {
        // Autoplay refused (power saver, policy). For a one-shot, fall back to idle
        // instead of freezing on its first frame; for idle, the poster stays visible.
        if (!isLoop(clip)) this.dispatch({ type: 'ended', clip });
      });
    }
  }

  private on(target: EventTarget, type: string, fn: () => void): void {
    target.addEventListener(type, fn);
    this.cleanups.push(() => target.removeEventListener(type, fn));
  }

  destroy(): void {
    for (const c of this.cleanups) c();
    for (const v of this.videos.values()) {
      v.pause();
      v.removeAttribute('src');
      v.load();
      v.remove();
    }
    this.videos.clear();
  }
}
