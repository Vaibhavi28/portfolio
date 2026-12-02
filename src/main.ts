import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/zen-kaku-gothic-new/latin-400.css';
import '@fontsource/zen-kaku-gothic-new/latin-700.css';
import './styles/main.css';

import { Avatar } from './avatar';
import { sections, type AvatarClip } from './content';
import { ramp, sectionProgress } from './lib/progress';
import { Scrubber } from './lib/scrub';
import {
  currentLayout,
  DESKTOP_QUERY,
  media,
  prefersReducedMotion,
  REDUCED_MOTION_QUERY,
  type Layout,
} from './media';
import { renderContact, renderResume } from './render';

function must<T extends Element>(selector: string, type: new () => T): T {
  const node = document.querySelector(selector);
  if (!(node instanceof type)) throw new Error(`Missing element: ${selector}`);
  return node;
}

const root = document.documentElement;
const introSection = must('#intro', HTMLElement);
const introVideo = must('#intro-video', HTMLVideoElement);
const introTitle = must('#intro-title', HTMLElement);
const introCue = must('#intro-cue', HTMLElement);
const transitionSection = must('#transition', HTMLElement);
const transitionVideo = must('#transition-video', HTMLVideoElement);
const resume = must('#resume', HTMLElement);
const resumeContent = must('#resume-content', HTMLElement);
const avatarStage = must('#avatar-stage', HTMLElement);
const finale = must('#finale', HTMLElement);
const ambientVideo = must('#ambient-video', HTMLVideoElement);
const nodVideo = must('#finale-nod', HTMLVideoElement);
const skipButton = must('#skip-intro', HTMLButtonElement);

const resumeSections = renderResume(resumeContent);
renderContact(must('#contact-links', HTMLUListElement));
must('#year', HTMLElement).textContent = String(new Date().getFullYear());

// ---------- media sources (re-chosen when the layout flips) ----------

let layout: Layout = currentLayout();
let reduced = prefersReducedMotion();

function setSource(video: HTMLVideoElement, src: string, poster?: string): void {
  if (poster) video.poster = poster;
  if (video.getAttribute('src') === src) return;
  video.src = src;
  video.load();
}

function markFailed(video: HTMLVideoElement): void {
  video.addEventListener('error', () => video.classList.add('is-failed'));
}
[introVideo, transitionVideo, ambientVideo, nodVideo].forEach(markFailed);

function applySources(): void {
  root.classList.toggle('is-reduced', reduced);
  root.classList.toggle('is-desktop', layout === 'desktop');
  const poster = layout === 'desktop' ? media.intro.posterDesktop : media.intro.posterMobile;
  if (reduced) {
    introTitle.style.opacity = '';
    introCue.style.opacity = '';
    // Reduced motion: still posters only; nothing scrubs or autoplays.
    introVideo.poster = poster;
    transitionVideo.poster = media.backdrop;
    ambientVideo.poster = media.ambient.poster;
    for (const v of [introVideo, transitionVideo, ambientVideo, nodVideo]) {
      if (!v.hasAttribute('src')) continue;
      v.pause();
      v.removeAttribute('src');
      v.load(); // drops the decoded frame so the poster shows again
    }
    return;
  }
  setSource(introVideo, media.intro[layout], poster);
  setSource(transitionVideo, media.transition[layout], media.backdrop);
  setSource(ambientVideo, media.ambient[layout], media.ambient.poster);
}
applySources();

const introScrub = new Scrubber(introVideo);
const transitionScrub = new Scrubber(transitionVideo);

// ---------- scroll-driven intro + transition ----------

let frame = 0;
function update(): void {
  frame = 0;
  if (reduced) return;
  const vh = window.innerHeight;
  const ir = introSection.getBoundingClientRect();
  const ip = sectionProgress(ir.top, ir.height, vh);
  if (ir.bottom > 0) introScrub.set(ip);
  introTitle.style.opacity = String(1 - ramp(ip, 0.04, 0.16));
  introCue.style.opacity = String(1 - ramp(ip, 0.0, 0.06));

  const tr = transitionSection.getBoundingClientRect();
  if (tr.top < vh && tr.bottom > 0) transitionScrub.set(sectionProgress(tr.top, tr.height, vh));

  skipButton.hidden = ir.bottom <= vh * 0.5;
}
function schedule(): void {
  if (frame === 0) frame = requestAnimationFrame(update);
}
window.addEventListener('scroll', schedule, { passive: true });
window.addEventListener('resize', schedule, { passive: true });
schedule();

skipButton.addEventListener('click', () => {
  resume.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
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
  { rootMargin: '50% 0px 50% 0px' },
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
    resumeSections.forEach((s) => sectionWatch.observe(s));
  } else if (!want && avatar) {
    nearResume.disconnect();
    sectionWatch.disconnect();
    avatar.destroy();
    avatar = null;
  }
}
syncAvatar();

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

// ---------- react to environment changes ----------

window.matchMedia(DESKTOP_QUERY).addEventListener('change', () => {
  layout = currentLayout();
  applySources();
  syncAvatar();
  schedule();
});
window.matchMedia(REDUCED_MOTION_QUERY).addEventListener('change', () => {
  reduced = prefersReducedMotion();
  applySources();
  syncAvatar();
  schedule();
});
