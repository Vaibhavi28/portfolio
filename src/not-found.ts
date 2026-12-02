import '@fontsource/space-grotesk/latin-700.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import './styles/main.css';

const video = document.querySelector('.nf-video');
if (video instanceof HTMLVideoElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    video.removeAttribute('autoplay');
    video.pause();
  }
  video.addEventListener('error', () => video.classList.add('is-failed'), true);
}
