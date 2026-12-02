import {
  certifications,
  education,
  experience,
  profile,
  projects,
  publications,
  sections,
  type SectionId,
} from './content';
import { el, link } from './lib/dom';

function dates(start: string, end: string): HTMLElement {
  return el('p', { className: 'dates' }, `${start} – ${end}`);
}

function bulletList(items: string[]): HTMLUListElement {
  return el('ul', { className: 'bullets' }, ...items.map((item) => el('li', {}, item)));
}

const renderers: Record<SectionId, () => Node[]> = {
  // Words light up as you scroll through About (see main.ts). Each word is its own text node.
  about: () =>
    profile.about.map((p) =>
      el(
        'p',
        { className: 'lede reveal' },
        ...p.split(/(\s+)/).map((part) => (/^\s+$/.test(part) ? part : el('span', { className: 'w' }, part))),
      ),
    ),

  education: () =>
    education.map((d) =>
      el(
        'article',
        { className: 'entry' },
        el('h3', {}, d.school),
        el('p', { className: 'meta' }, d.degree),
        el('p', { className: 'meta' }, `${d.location} · ${d.detail}`),
        dates(d.start, d.end),
      ),
    ),

  experience: () =>
    experience.map((r) =>
      el(
        'article',
        { className: 'entry' },
        el('h3', {}, r.title),
        el('p', { className: 'meta' }, `${r.org} · ${r.location}`),
        dates(r.start, r.end),
        bulletList(r.bullets),
      ),
    ),

  projects: () =>
    projects.map((p) =>
      el(
        'article',
        { className: p.flagship ? 'entry entry--flagship' : 'entry' },
        el('h3', {}, p.name, el('span', { className: 'tag' }, p.status)),
        el('p', { className: 'stack' }, p.stack.join(' · ')),
        dates(p.start, p.end),
        bulletList(p.bullets),
        p.link ? el('p', { className: 'entry-link' }, link(p.link.label, p.link.href)) : null,
      ),
    ),

  publications: () =>
    publications.map((p) =>
      el(
        'article',
        { className: 'entry' },
        el('h3', {}, p.title, el('span', { className: 'tag' }, p.note)),
        el('p', { className: 'meta' }, p.authors),
        el('p', { className: 'meta' }, p.venue),
      ),
    ),

  certifications: () => [bulletList(certifications)],
};

/** Builds every resume section into `root`. Returns the section elements for observers. */
export function renderResume(root: HTMLElement): HTMLElement[] {
  const built = sections.map((s, i) => {
    const headingId = `${s.id}-title`;
    return el(
      'section',
      { className: 'resume-section', id: s.id, 'aria-labelledby': headingId, 'data-avatar': s.avatar },
      el(
        'h2',
        { id: headingId, tabindex: '-1' },
        el('span', { className: 'index', 'aria-hidden': 'true' }, String(i + 1).padStart(2, '0')),
        s.title,
      ),
      ...renderers[s.id](),
    );
  });
  root.replaceChildren(...built);
  return built;
}

export function renderContact(root: HTMLElement): void {
  root.replaceChildren(...profile.links.map((l) => el('li', {}, link(l.label, l.href, 'contact-link'))));
}
