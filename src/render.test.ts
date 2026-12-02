import { describe, expect, it } from 'vitest';
import * as content from './content';
import { el, link } from './lib/dom';
import { isSafeHref } from './lib/safe-url';
import { renderContact, renderResume } from './render';

function allLinks(): string[] {
  return [
    ...content.profile.links.map((l) => l.href),
    ...content.projects.flatMap((p) => (p.link ? [p.link.href] : [])),
  ];
}

describe('content', () => {
  it('only contains allow-listed links', () => {
    for (const href of allLinks()) expect(isSafeHref(href), href).toBe(true);
  });

  it('contains no phone numbers', () => {
    const text = JSON.stringify(content);
    expect(text).not.toMatch(/\+?\d[\d\s().-]{8,}\d/);
  });

  it('maps every section to a unique id', () => {
    const ids = content.sections.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('render', () => {
  it('renders all sections with headings', () => {
    const root = document.createElement('div');
    const built = renderResume(root);
    expect(built).toHaveLength(content.sections.length);
    for (const s of content.sections) {
      expect(root.querySelector(`#${s.id} h2`)?.textContent).toContain(s.title);
    }
  });

  it('marks external links noopener noreferrer and new-tab', () => {
    const ul = document.createElement('ul');
    renderContact(ul);
    const anchors = [...ul.querySelectorAll('a')];
    expect(anchors.length).toBe(content.profile.links.length);
    for (const a of anchors) {
      if (a.href.startsWith('mailto:')) {
        expect(a.target).toBe('');
      } else {
        expect(a.target).toBe('_blank');
        expect(a.rel).toBe('noopener noreferrer');
      }
    }
  });
});

describe('dom builder', () => {
  it('treats markup in text as text', () => {
    const payload = '<img src=x onerror="alert(1)">';
    const node = el('p', {}, payload);
    expect(node.textContent).toBe(payload);
    expect(node.querySelector('img')).toBeNull();
  });

  it('refuses event handler, style and unsafe URL attributes', () => {
    expect(() => el('div', { onclick: 'x' })).toThrow();
    expect(() => el('div', { OnMouseOver: 'x' })).toThrow();
    expect(() => el('div', { style: 'x' })).toThrow();
    expect(() => el('a', { href: 'javascript:alert(1)' })).toThrow();
    expect(() => el('img', { src: '/x.png' })).toThrow();
    expect(() => link('x', 'data:text/html,hi')).toThrow();
  });
});
