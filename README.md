# vaibhavikathepuri.tech

Portfolio of Vaibhavi Kathepuri: scroll-driven intro, a dojo-backed resume with an animated avatar
(desktop), and a full-screen contact finale. Static site, Vite + TypeScript, no runtime dependencies.

## Quick start

```bash
npm ci
npm run media        # once: builds public/media from raw clips (see below)
npm run dev          # http://localhost:5173
npm run check        # lint, format, header sync, tests, build — same as CI
npm run preview      # production build served WITH the production security headers
```

Node 22.12+. If `npm ci` crashes with `reading 'edgesOut'`, that's an npm 10 bug: use `npx npm@11 ci`.

## Media

Raw clips are not committed. Put these in `raw/` (git-ignored), then run `npm run media` (needs ffmpeg 6+):

| raw/ file        | what it is                     |
| ---------------- | ------------------------------ |
| `intro.mp4`      | opening shot (scroll-scrubbed) |
| `transition.mp4` | intro → dojo (scroll-scrubbed) |
| `idle.mp4`       | avatar idle loop               |
| `point.mp4`      | avatar point (Projects)        |
| `halfdraw.mp4`   | avatar half-draw (Experience)  |
| `nod.mp4`        | avatar nod (finale, desktop)   |
| `404.mp4`        | 404 page loop                  |
| `ambient.mp4`    | finale ambient loop            |

The intro and transition become one AVIF frame sequence (WebP fallback) (`public/media/stage/`), painted on a canvas as you
scroll — smoother and sharper than scrubbing a video. Its last frame is reused as the resume backdrop so the
hand-off is pixel-identical. Phones get 9:16 centre crops.

Optional sharpening: `bash scripts/upscale/run.sh` upscales those frames 2× with Real-ESRGAN's anime-video model
(CPU, ~1 hour, no GPU or paid service). Run it before `npm run media`, which picks the sharpened frames up
automatically. Commit the generated `public/media/` files.

## Editing content

Everything you'd change lives in `src/content.ts`. Tests reject unsafe links and phone numbers.

## Layout rules

- **Desktop** (≥ 900px wide, landscape): intro → transition → resume beside the avatar → finale (ambient + nod).
- **Phone**: intro → transition → resume over the static dojo backdrop → finale (ambient). No avatar.
- **Reduced motion**: still posters, no scrubbing, no autoplay.

## Security

| Control                                                                                                        | Where                                                          |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Strict CSP (`default-src 'none'`, self-only scripts/styles/media, Trusted Types, no framing)                   | `vercel.json`, `public/_headers`                               |
| HSTS, nosniff, Referrer-Policy, Permissions-Policy, COOP/CORP, X-Frame-Options                                 | same                                                           |
| Header files can't drift apart                                                                                 | `scripts/check-headers.mjs` (CI)                               |
| No HTML sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `DOMParser`, inline handlers) | ESLint rules in `eslint.config.js`                             |
| All text set via text nodes; `on*`/`style` attributes refused; hrefs allow-listed to `https:`/`mailto:`        | `src/lib/dom.ts`, `src/lib/safe-url.ts` + tests                |
| External links `rel="noopener noreferrer"`                                                                     | `src/lib/dom.ts`                                               |
| No inline scripts/styles in built HTML                                                                         | CI step                                                        |
| No forms, no cookies, no third-party requests, self-hosted fonts and media                                     | by design                                                      |
| Exact-pinned deps, lockfile, `npm audit` in CI, Dependabot with 14-day cooldown                                | `package.json`, `.github/`                                     |
| Vulnerability disclosure contact                                                                               | `public/.well-known/security.txt` (**renew `Expires` yearly**) |

Phone number is deliberately not on the site.

## Deploy (when the domain is ready)

Vercel (recommended): import the GitHub repo → framework “Vite” → deploy. `vercel.json` applies the headers.
Netlify / Cloudflare Pages: build `npm run build`, output `dist`; `public/_headers` applies the headers.

After the first deploy, verify with <https://securityheaders.com> and <https://observatory.mozilla.org>.

### Domain hardening (registrar)

1. 2FA on the registrar account; turn on transfer lock and auto-renew. Never let it lapse.
2. Enable DNSSEC.
3. Add a CAA record so only your host's CA can issue certs, e.g. `0 issue "letsencrypt.org"`.
4. Once HTTPS has been stable for a few weeks, consider adding `preload` to HSTS and submitting to hstspreload.org
   (hard to undo — only do it if every subdomain will be HTTPS forever).
