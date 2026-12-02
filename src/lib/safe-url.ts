/**
 * Allow-list for any URL that ends up in an href.
 * Only absolute https: URLs and mailto: addresses are accepted, which blocks
 * javascript:, data:, vbscript:, protocol-relative and relative tricks.
 */
const MAILTO = /^mailto:[^\s@<>"'`]+@[^\s@<>"'`]+\.[^\s@<>"'`]+$/i;

export function isSafeHref(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const value = raw.trim();
  if (value !== raw || value.length === 0 || value.length > 2048) return false;
  // Control characters and whitespace can be used to smuggle schemes past naive checks.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F\u007F\s]/.test(value)) return false;

  if (value.toLowerCase().startsWith('mailto:')) return MAILTO.test(value);

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return url.protocol === 'https:' && url.hostname.length > 0 && url.username === '' && url.password === '';
}

/** True when the link leaves the site (opens in a new tab with noopener). */
export function isExternal(href: string, siteHost: string): boolean {
  if (href.toLowerCase().startsWith('mailto:')) return false;
  try {
    return new URL(href).hostname !== siteHost;
  } catch {
    return false;
  }
}
