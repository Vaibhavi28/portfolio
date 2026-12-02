import '@fontsource/space-grotesk/latin-700.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import './styles/main.css';

import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

import { Avatar } from './avatar';
import { sections, type AvatarClip } from './content';
import { ramp, sectionProgress } from './lib/progress';
import {
  currentLayout,
  DESKTOP_QUERY,
  frames,
  isLandscape,
  LANDSCAPE_QUERY,
  media,
  prefersReducedMotion,
  REDUCED_MOTION_QUERY,
  type Layout,
} from './media';
import { renderContact, renderResume } from './render';
import { FrameStage } from './stage';

function must<T extends Element>(selector: string, type: new () => T): T {
  const node = document.querySelector(selector);
  if (!(node instanceof type)) throw new Error(`Missing element: ${selector}`);
  return node;
}

const root = document.documentElement;
const stageSection = must('#stage', HTMLElement);
const canvas = must('#stage-canvas', HTMLCanvasElement);
const introTitle = must('#intro-title', HTMLElement);
const introCue = must('#intro-cue', HTMLElement);
const resume = must('#resume', HTMLElement);
const resumeContent = must('#resume-content', HTMLElement);
const avatarStage = must('#avatar-stage', HTMLElement);
const finale = must('#finale', HTMLElement);
const ambientVideo = must('#ambient-video', HTMLVideoElement);
const nodVideo = must('#finale-nod', HTMLVideoElement);
const skipButton = must('#skip-intro', HTMLButtonElement);
const loader = must('#stage-loader', HTMLElement);
const loaderBar = must('#stage-loader-bar', HTMLElement);
const loaderText = must('#stage-loader-text', HTMLElement);

const resumeSections = renderResume(resumeContent);
const aboutSection = must('#about', HTMLElement);
const aboutWords = [...aboutSection.querySelectorAll<HTMLElement>('.reveal .w')];
renderContact(must('#contact-links', HTMLUListElement));
must('#year', HTMLElement).textContent = String(new Date().getFullYear());

let layout: Layout = currentLayout();
let landscape = isLandscape();
let reduced = prefersReducedMotion();

// ---------- intro + transition: one frame sequence on a canvas ----------

const stage = new FrameStage(canvas);
// Hold the intro behind a loader until every frame is in memory: a half-loaded sequence
// plays in visible jumps, which looks broken on slow connections.
stage.onProgress = (loaded, total): void => {
  const pct = total === 0 ? 100 : Math.floor((loaded / total) * 100);
  loaderBar.style.transform = `scaleX(${String(pct / 100)})`;
  loaderText.textContent = `${String(pct)}%`;
  const ready = loaded >= total;
  root.classList.toggle('stage-loading', !ready);
  loader.setAttribute('aria-hidden', String(ready));
};
root.style.setProperty('--frames', String(frames.count));

function loadFrames(): void {
  const set = landscape ? frames.landscape : frames.portrait;
  // Reduced motion: only the first frame, shown as a still.
  stage.use(set, reduced ? 1 : Infinity);
  stage.resize();
}

// ---------- finale media ----------

function setSource(video: HTMLVideoElement, src: string, poster?: string): void {
  if (poster) video.poster = poster;
  if (video.getAttribute('src') === src) return;
  video.src = src;
  video.load();
}

for (const v of [ambientVideo, nodVideo]) {
  v.addEventListener('error', () => v.classList.add('is-failed'));
}

function applyMode(): void {
  root.classList.toggle('is-reduced', reduced);
  root.classList.toggle('is-desktop', layout === 'desktop');
  if (reduced) {
    for (const v of [ambientVideo, nodVideo]) {
      if (!v.hasAttribute('src')) continue;
      v.pause();
      v.removeAttribute('src');
      v.load(); // drop the decoded frame so the poster shows
    }
    ambientVideo.poster = media.ambient.poster;
    introTitle.style.opacity = '';
    introCue.style.opacity = '';
    return;
  }
  setSource(ambientVideo, media.ambient[layout], media.ambient.poster);
}

// ---------- smooth scrolling ----------
// Wheel input glides with inertia (touch keeps native momentum). Everything scroll-driven
// reads the smoothed position, which is what makes the intro feel continuous.
let lenis: Lenis | null = null;
function syncSmoothScroll(): void {
  if (!reduced && !lenis) {
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9, smoothWheel: true });
    lenis.on('scroll', schedule);
    const loop = (time: number): void => {
      if (!lenis) return;
      lenis.raf(time);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    stage.ease = 1; // the page scroll is already eased; don't ease twice
  } else if (reduced && lenis) {
    lenis.destroy();
    lenis = null;
    stage.ease = 0.14;
  }
}

// ---------- scroll ----------

let frame = 0;
function update(): void {
  frame = 0;
  const vh = window.innerHeight;
  root.classList.toggle('in-resume', resume.getBoundingClientRect().top < vh * 0.6);
  revealWords(vh);
  if (reduced) {
    root.classList.remove('stage-done');
    return;
  }

  const sr = stageSection.getBoundingClientRect();
  const p = sectionProgress(sr.top, sr.height, vh);
  if (sr.bottom > 0) stage.set(p);
  // Once the last frame is up, hide the pin: the fixed backdrop underneath is that same frame,
  // so instead of the canvas visibly sliding away, nothing moves at all.
  root.classList.toggle('stage-done', p >= 1);
  // The name fades as she starts walking.
  introTitle.style.opacity = String(1 - ramp(p, 0.02, 0.1));
  introCue.style.opacity = String(1 - ramp(p, 0, 0.03));
  skipButton.hidden = sr.bottom <= vh * 1.2;
}
let litWords = -1;
function revealWords(vh: number): void {
  const r = aboutSection.getBoundingClientRect();
  // From the section top at 85% of the screen until it reaches 20%.
  const p = reduced ? 1 : ramp((vh * 0.85 - r.top) / (vh * 0.65), 0, 1);
  const lit = Math.round(p * aboutWords.length);
  if (lit === litWords) return;
  litWords = lit;
  aboutWords.forEach((w, i) => w.classList.toggle('is-lit', i < lit));
}

function schedule(): void {
  if (frame === 0) frame = requestAnimationFrame(update);
}
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener(
  'resize',
  () => {
    stage.resize();
    schedule();
  },
  { passive: true },
);

skipButton.addEventListener('click', () => {
  if (lenis) lenis.scrollTo(resume, { immediate: true, force: true });
  else resume.scrollIntoView({ behavior: 'auto', block: 'start' });
  must('#about-title', HTMLElement).focus({ preventScroll: true });
});

// ---------- desktop avatar ----------

let avatar: Avatar | null = null;
const nearResume = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!avatar) continue;
      if (e.isIntersecting) avatar.load();
      avatar.setVisible(e.isIntersecting);
    }
  },
  { rootMargin: '100% 0px 50% 0px' },
);

const sectionWatch = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting || !avatar) continue;
      const clip = (e.target as HTMLElement).dataset.avatar as AvatarClip | undefined;
      if (clip && sections.some((s) => s.avatar === clip)) avatar.request(clip);
    }
  },
  { rootMargin: '-45% 0px -45% 0px' },
);

function syncAvatar(): void {
  const want = layout === 'desktop' && !reduced;
  if (want && !avatar) {
    avatar = new Avatar(avatarStage);
    nearResume.observe(resume);
    resumeSections.forEach((s) => {
      sectionWatch.observe(s);
    });
  } else if (!want && avatar) {
    nearResume.disconnect();
    sectionWatch.disconnect();
    avatar.destroy();
    avatar = null;
  }
}

// ---------- finale: ambient loop + one nod per visit ----------

let nodPlayed = false;
const finaleWatch = new IntersectionObserver(
  ([entry]) => {
    if (!entry || reduced) return;
    if (entry.isIntersecting) {
      ambientVideo.play().catch(() => undefined);
      if (layout === 'desktop' && !nodPlayed) {
        nodPlayed = true;
        setSource(nodVideo, media.avatar.nod, media.avatar.poster);
        nodVideo.play().catch(() => undefined);
      }
    } else {
      ambientVideo.pause();
    }
  },
  { threshold: 0.35 },
);
finaleWatch.observe(finale);

// ---------- boot + environment changes ----------

applyMode();
syncSmoothScroll();
loadFrames();
syncAvatar();
schedule();

window.matchMedia(DESKTOP_QUERY).addEventListener('change', () => {
  layout = currentLayout();
  applyMode();
  syncAvatar();
  schedule();
});
window.matchMedia(LANDSCAPE_QUERY).addEventListener('change', () => {
  landscape = isLandscape();
  loadFrames();
  schedule();
});
window.matchMedia(REDUCED_MOTION_QUERY).addEventListener('change', () => {
  reduced = prefersReducedMotion();
  applyMode();
  syncSmoothScroll();
  loadFrames();
  syncAvatar();
  schedule();
});
