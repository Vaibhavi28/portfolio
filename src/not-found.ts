import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/zen-kaku-gothic-new/latin-400.css';
import './styles/main.css';

const video = document.querySelector('.nf-video');
if (video instanceof HTMLVideoElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    video.removeAttribute('autoplay');
    video.pause();
  }
  video.addEventListener('error', () => video.classList.add('is-failed'), true);
}
