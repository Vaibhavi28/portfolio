import { describe, expect, it } from 'vitest';
import { isExternal, isSafeHref } from './safe-url';

describe('isSafeHref', () => {
  it.each(['https://github.com/Vaibhavi28', 'https://binexplain.com/', 'mailto:someone@example.com'])(
    'accepts %s',
    (href) => {
      expect(isSafeHref(href)).toBe(true);
    },
  );

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'http://example.com',
    '//evil.example',
    '/relative',
    'https://user:pass@example.com',
    'mailto:',
    'mailto:not-an-email',
    'mailto:a@b.c?body=<script>',
    '',
    'https://' + 'a'.repeat(3000) + '.com',
  ])('rejects %j', (href) => {
    expect(isSafeHref(href)).toBe(false);
  });
});

describe('isExternal', () => {
  it('treats other hosts as external and mail as internal', () => {
    expect(isExternal('https://github.com/x', 'vaibhavikathepuri.tech')).toBe(true);
    expect(isExternal('https://vaibhavikathepuri.tech/x', 'vaibhavikathepuri.tech')).toBe(false);
    expect(isExternal('mailto:a@b.co', 'vaibhavikathepuri.tech')).toBe(false);
  });
});
