import { isExternal, isSafeHref } from './safe-url';
import { site } from '../content';

type Child = Node | string | null | undefined | false;

interface Attrs {
  className?: string;
  id?: string;
  [attr: string]: string | undefined;
}

/**
 * Minimal, injection-safe element builder.
 * - Text is always inserted with text nodes (never parsed as HTML).
 * - Event-handler attributes (on*) and style attributes are refused.
 * - href values must pass the https/mailto allow-list.
 */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined) continue;
    if (name === 'className') {
      node.className = value;
      continue;
    }
    const lower = name.toLowerCase();
    if (lower.startsWith('on') || lower === 'style' || lower === 'srcdoc') {
      throw new Error(`Refusing unsafe attribute: ${name}`);
    }
    if (lower === 'href' || lower === 'src' || lower === 'action' || lower === 'formaction') {
      if (lower !== 'href' || !isSafeHref(value)) {
        throw new Error(`Refusing unsafe URL attribute: ${name}`);
      }
    }
    node.setAttribute(name, value);
  }
  append(node, children);
  return node;
}

export function append(parent: Node, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    parent.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
}

/** A link that is safe by construction; external links open in a new tab without opener/referrer. */
export function link(label: string, href: string, className?: string): HTMLAnchorElement {
  const external = isExternal(href, site.domain);
  return el(
    'a',
    {
      className,
      href,
      target: external ? '_blank' : undefined,
      rel: external ? 'noopener noreferrer' : undefined,
    },
    label,
    external ? el('span', { className: 'visually-hidden' }, ' (opens in a new tab)') : null,
  );
}
