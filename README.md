# Akbar Azizov — Android × AI

[![CI](https://github.com/Akbar02Work/portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/Akbar02Work/portfolio/actions/workflows/ci.yml)

[![Performance 100/100](https://img.shields.io/badge/Performance-100%2F100-15803d)](https://pagespeed.web.dev/analysis/https-www-akbar02work-com-ru/olhg42ewp9lyxb5emwobgg?form_factor=mobile)
[![Accessibility 100/100](https://img.shields.io/badge/Accessibility-100%2F100-15803d)](https://pagespeed.web.dev/analysis/https-www-akbar02work-com-ru/olhg42ewp9lyxb5emwobgg?form_factor=mobile)
[![Best Practices 100/100](https://img.shields.io/badge/Best%20Practices-100%2F100-15803d)](https://pagespeed.web.dev/analysis/https-www-akbar02work-com-ru/olhg42ewp9lyxb5emwobgg?form_factor=mobile)
[![SEO 100/100](https://img.shields.io/badge/SEO-100%2F100-15803d)](https://pagespeed.web.dev/analysis/https-www-akbar02work-com-ru/olhg42ewp9lyxb5emwobgg?form_factor=mobile)

PageSpeed Insights · `/ru` · [Mobile](https://pagespeed.web.dev/analysis/https-www-akbar02work-com-ru/olhg42ewp9lyxb5emwobgg?form_factor=mobile) · [Desktop](https://pagespeed.web.dev/analysis/https-www-akbar02work-com-ru/olhg42ewp9lyxb5emwobgg?form_factor=desktop) · 28 Dec 2026 (Minsk)

<p align="center">
  <a href="https://www.akbar02work.com">
    <img src="public/og-image.png" alt="Business portfolio preview" width="49%" />
  </a>
  <a href="https://www.akbar02work.com/creative/">
    <img src="public/creative/og-image.png" alt="Creative portfolio preview" width="49%" />
  </a>
</p>

https://github.com/user-attachments/assets/e02d29a1-7798-4bcb-b27d-bea5fb51a902

[Business](https://www.akbar02work.com) presents projects and engineering
decisions. [Creative](https://www.akbar02work.com/creative/) presents motion,
atmosphere and personality. Both ship from one repository and support English
and Russian. Business has separate [`/ru`](https://www.akbar02work.com/ru)
URLs. Creative uses an `/en` suffix for English. Switching versions keeps the language.

Business has two case studies. **AI Voice Notes** is an Android app that records
notes, transcribes Russian and English and writes summaries on the phone, with
cloud processing as a Google Play subscription. **Lumingo** is a language-learning
product: a web app in open beta and an Android client on its way to release. Its
gallery switches between computer and phone screens. The catalog supplies the EN/RU
routes, navigation and sitemap. The Google Play button stays inactive until
a listing URL is set. Creative has its own indexable interactive demos for both projects.

## Repository map

| Location | Purpose |
| --- | --- |
| `src/` | Business: React 18, TypeScript, Tailwind, React Router |
| `src/data/`, `src/i18n/` | Project content, publication, EN/RU copy and locale routes |
| `public/creative/` | Creative: hand-written HTML, CSS and ES modules, localized at build time |
| `public/old/` | Intentional public archive, excluded from indexing |
| `scripts/`, `tests/e2e/` | Build integration, static release checks and profiling |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Owner decisions on content and interaction |
| [Performance audit](docs/audits/audit-and-optimization-plan.md) | Current measurements, completed changes and remaining work |

## Local development

Use Node.js 24 and npm, matching [CI](.github/workflows/ci.yml).

```bash
npm ci
npm run dev
```

Vite serves Business at `http://127.0.0.1:1618/` and Creative at
`http://127.0.0.1:1618/creative/`. Three quick logo clicks on the Business
home page open a chooser for Creative and Old. To test from another device on a
trusted network, run `VITE_DEV_HOST=0.0.0.0 npm run dev`.

The header and mobile menu keep the text wordmark. The favicon and home-screen
icons use a static A2W mark.

## Build

`npm run build` builds Business and copies Creative and the archive into `dist/`.
`npm run preview` serves the result with Vite. Release checks use
`scripts/serve-static.mjs` to test production 404 responses and headers.

Edit Creative directly in `public/creative/`. Its markup is Russian; `js/en.js`
holds the English text, so every new Russian string needs an entry there. Site-wide
CSP forbids inline scripts. A link may name the language: `?lang=en` or `?lang=ru`.
The build writes English copies of the three pages (`scripts/creative-pages.mjs`)
and stops at a string without a translation; `vercel.json` serves them at `/creative/en`,
`/creative/voicenotes/en` and `/creative/lumingo/en`. It also minifies the scripts of
Creative and `public/door/` and moves them with the styles to `assets/creative-<hash>/`,
which browsers can cache for a year. The build checks local module and worker paths
and relative CSS resources. If a tab misses an old town module after a new release,
the lesson continues with still pictures.

`public/door/` is shared by both versions: `door.js` draws the transition between
them, `place.js` keeps the reader’s place when the window changes its width and on
the way back from a project, `rail.js` is the scrollbar. The version switch opens the
same page of the other version from its start.

Business renders the EN/RU home and project pages at build time from
`src/entry-server.tsx`. Each project ships one gallery preview. The client
hydrates the page and adds the interactive gallery and player. Storage and
media queries use the server snapshot during hydration (`src/lib/hydration.ts`).
The build and client navigator share `src/lib/seo.ts` for metadata and alternate
links. Both versions use `src/lib/structuredData.ts` for JSON-LD. The build lists
public pages in `dist/sitemap.xml` and `dist/llms.txt`, with Business first.
The archive and 404 pages are excluded from both. Unknown routes return
static 404s. The error page selects EN/RU from its URL and uses the saved
theme. Localization of the static fallback requires JavaScript.

## Checks

Choose focused checks for the files changed. Existing commands include `npm test`,
`npm run typecheck`, `npm run lint:all`, and `npm run test:scripts`.

For a release:

```bash
npx playwright install chromium
npm run ci:full
```

`npm run ci` checks lint, import cycles, TypeScript, unit tests, the production
build, script tests and the 150 KiB gzip limit for initial Business JS/CSS.
`npm run ci:full` also runs Chromium E2E.
The [Creative lab](docs/audits/creative-lab.md) covers first-failure diagnostics,
per-page startup budgets and reproducible browser measurements.

`npm run test:e2e` builds the site and runs Playwright. The local server in
`scripts/serve-static.mjs` reads `vercel.json` to test redirects, rewrites and
404 responses. It emulates a subset of Vercel’s routing rules.
For the additional CI checks, install `npx playwright install firefox webkit`, then
run `npx playwright test --browser=firefox --browser=webkit --grep @compat`
after a build. Some of the full Chromium suite uses CDP.

Direct pushes to `main` deploy automatically through Vercel. PRs are optional.
The advisory `portfolio-ci` job reports the build, two Chromium shards and
both smoke suites on PRs and pushes to main. See the
[release procedure](docs/audits/creative-lab.md#release) for optional Preview checks.

## Configuration and release

| Variable | Use |
| --- | --- |
| `VITE_SENTRY_DSN` | Optional Business error monitoring, enabled only in production |
| `VITE_SOURCEMAP=true` | Enables production source maps; CI sets it for verification |
| `VITE_BASE_URL` | Vite base path, defaults to `/` |
| `VITE_DEV_HOST` / `VITE_DEV_PORT` | Business dev host/port; default port is 1618 |
| `ANALYZE=true` | Bundle visualization via `npm run analyze` |

`VITE_*` values are build-time client configuration, not a place for private keys.
Business includes Vercel Speed Insights; actual telemetry configuration is checked
on the deployment.

Hosting is configured for Vercel with `dist/` output and `vercel.json` routing,
CSP and cache rules. Stable public files cache for one day. The build gives Business fonts,
portraits, project previews, VoiceNotes posters and theme-init.js content hashes
so they cache for a year alongside bundled JS/CSS. HTML has no long-lived override.
Rename unversioned assets when an immediate refresh is needed.

Before publishing, run release checks and verify the candidate deployment:
EN/RU direct routes and reload, 404, CV, contacts, gallery, language/theme,
transitions to Creative and Old, metadata and asset loading. Confirm the deployment
branch and previous-deployment rollback in Vercel rather than relying on an old
handoff. Publishing is a separate owner-authorized action.

## Images and performance

`npm run optimize:images` creates raster derivatives and writes public assets.
The production build generates smaller WebP variants for the Lumingo and VoiceNotes
cards. Home preloads share responsive portrait sizes with React. Public case routes preload
the case JavaScript while gallery screenshots load as they approach the viewport.
Profiling commands and measurement limits are in the
[performance audit](docs/audits/audit-and-optimization-plan.md#локальные-замеры).

## Ownership and license

AI tools assisted implementation, review and documentation. Product direction,
project claims and release acceptance remain the owner's responsibility.
The implementation code uses MIT; visual identity, written content, CV, photos
and project media are excluded from reuse. See [LICENSE](LICENSE).
