# Akbar Azizov — Android × AI

[![CI](https://github.com/Akbar02Work/portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/Akbar02Work/portfolio/actions/workflows/ci.yml)

<p align="center">
  <a href="https://www.akbar02work.com">
    <img src="public/og-image.png" alt="Business portfolio preview" width="49%" />
  </a>
  <a href="https://www.akbar02work.com/creative/">
    <img src="public/creative/og-image.png" alt="Creative portfolio preview" width="49%" />
  </a>
</p>

https://github.com/user-attachments/assets/e02d29a1-7798-4bcb-b27d-bea5fb51a902

One portfolio, two interfaces: [Business](https://www.akbar02work.com) presents
projects and engineering decisions; [Creative](https://www.akbar02work.com/creative/)
presents motion, atmosphere and personality. Both ship from one repository.
Both support English and Russian: Business has separate [`/ru`](https://www.akbar02work.com/ru)
URLs, Creative switches in place, and the choice is shared between them. The previous
Creative, Signal Lab, stays at [`/signal-lab/`](https://www.akbar02work.com/signal-lab/).

The public case is **AI Voice Notes** (`voicenotes`). **Lumingo is in development
and unpublished** (`published: false`); its DEV-only preview uses `?preview=1`.
With `comingSoon: true` the home page shows it after the published cases as a
non-clickable "Coming soon" card; it still has no route, menu entry or sitemap URL.
A case header shows GitHub (or Website) as a button; AI Voice Notes'
`links.googlePlay: null` adds a grey, inactive Google Play button beside it. Set the
listing URL to turn it into a link.
The catalog controls public routes, cards, navigation, sitemap and Signal Lab
cards. Creative is not driven by the catalog: its unlisted (`noindex`) pages present
both AI Voice Notes and Lumingo. The production build includes only public cards and published case
data. Draft media under `public/projects/<slug>/` stays out of `dist/`.
Both EN/RU CV files retain links to the hidden Lumingo case at the owner's request.

## Repository map

| Location | Purpose |
| --- | --- |
| `src/` | Business: React 18, TypeScript, Tailwind, React Router |
| `src/data/`, `src/i18n/` | Project content, publication, EN/RU copy and locale routes |
| `public/creative/` | Creative: hand-written HTML, CSS and ES modules, no build step |
| `signal-lab/` | Signal Lab, the previous Creative: independent React 19 app with GSAP, Lenis and WebGL |
| `public/signal-lab/` | Generated Signal Lab embed included in the root build |
| `public/old/` | Intentional public archive, excluded from indexing |
| `scripts/`, `tests/e2e/` | Build integration, static release checks and profiling |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Owner decisions on content and interaction |
| [Lumingo contract](docs/specs/2026-08-07-lumingo-portfolio-design.md) | Platform behavior and future publication |
| [Performance audit](docs/audits/audit-and-optimization-plan.md) | Current measurements, completed changes and remaining work |

## Local development

Use Node.js 24 and npm, matching [CI](.github/workflows/ci.yml). Install each app
from its lockfile:

```bash
npm ci
npm --prefix signal-lab ci
npm run dev
```

The pair supervisor runs Business at `http://127.0.0.1:1618/`, with Creative at
`http://127.0.0.1:1618/creative/`, and Signal Lab at `https://127.0.0.1:2618/`
(local HTTPS). It uses POSIX process groups and is intended
for Linux/macOS. Occupied ports cause startup to fail without stopping their owner.
`npm run dev:pair:stop` stops only this checkout's supervisor and children.

Both servers listen on 127.0.0.1 by default. To test from another device on a
trusted network, run `VITE_DEV_HOST=0.0.0.0 npm run dev:pair`.

For Business and Creative without Signal Lab use `npm run dev:business`. For
Signal Lab alone use `npm --prefix signal-lab run dev`. Three quick logo clicks on
the Business home page open a chooser for Creative, Signal Lab and Old.

The header and mobile menu keep the text wordmark. The favicon and home-screen
icons use a static A2W mark.

## Build and embed

| Command | Behavior |
| --- | --- |
| `npm run build` | Builds Business and copies Creative and the saved Signal Lab embed into `dist/` |
| `npm run build:signal-lab` | Builds Signal Lab with `/signal-lab/` base and replaces `public/signal-lab/` |
| `npm run build:all` | Refreshes Signal Lab, then builds Business |
| `npm run check:signal-lab-drift` | Rebuilds Signal Lab and compares the embed byte for byte without updating it |
| `npm run preview` | Standard Vite preview; does not validate production 404/header behavior |

Edit Creative directly in `public/creative/`. Its markup is Russian; `js/lang.js`
holds the English text, so every new Russian string needs an entry there. Site-wide
CSP forbids inline scripts.

After Signal Lab source or catalog publication changes, refresh the embed on
Linux/macOS and include its output with the change. Windows output hashes may
differ: use the ordinary Business build with the saved embed there. The embed
script can install Signal Lab dependencies if they are missing; install them
explicitly first when preparing a reproducible build.

Business builds route-specific EN/RU metadata and `dist/sitemap.xml` from the
public catalog. The EN/RU home pages also ship their markup, rendered at build
time from `src/entry-server.tsx`, and the client hydrates it. Project pages carry
metadata only. State that depends on storage or media queries starts from the
server value during hydration (`src/lib/hydration.ts`). Unknown and
hidden routes return static 404s; the error page selects EN/RU from its URL and
uses the saved theme. Localization of the static fallback requires JavaScript.

## Checks

Choose focused checks for the files changed. Existing commands include `npm test`,
`npm run typecheck`, `npm run lint:all`, and `npm run test:scripts`.

For a release:

```bash
npx playwright install chromium
npm run ci:full
```

`npm run ci` checks both apps: Signal Lab lint/build/drift/budget, Business lint,
cycles, TypeScript, unit tests, script tests, build and budget. `ci:full` adds
Chromium E2E. Gzip limits are 150 KiB for Business initial JS/CSS and 150 KiB for
all Signal Lab JS/CSS. Test counts and current sizes come from command output.

`npm run test:e2e` builds **Business with Creative and the saved Signal Lab embed**, then runs
Playwright. Its server reads `vercel.json` through `scripts/serve-static.mjs` and
checks real 404 responses locally. It is a bounded server, not a Vercel emulator.
For other engines, install them with `npx playwright install firefox webkit`, then
run `npx playwright test --browser=firefox` or `--browser=webkit` after a build.

## Configuration and release

| Variable | Use |
| --- | --- |
| `VITE_SENTRY_DSN` | Optional Business error monitoring, enabled only in production |
| `VITE_SOURCEMAP=true` | Enables production source maps; CI sets it for verification |
| `VITE_BASE_URL` | Vite base path; root defaults to `/`, embedded Signal Lab uses `/signal-lab/` |
| `VITE_SIGNAL_LAB_URL` / `VITE_BUSINESS_URL` | Overrides cross-app destinations in Business / Signal Lab |
| `VITE_DEV_HOST` / `VITE_DEV_PORT` | Business dev host/port; default port is 1618 |
| `ANALYZE=true` | Bundle visualization via `npm run analyze` |

`VITE_*` values are build-time client configuration, not a place for private keys.
Business includes Vercel Speed Insights; actual telemetry configuration is checked
on the deployment. Production cross-app links default to the current origin.

Hosting is configured for Vercel with `dist/` output and `vercel.json` routing,
CSP and cache rules. Fonts, portraits, project media and bootstrap scripts cache for one day;
hashed JS/CSS cache for one year, immutable. HTML has no long-lived override.
Rename unversioned assets when an immediate refresh is needed.

Before publishing, run release checks and verify the candidate deployment:
EN/RU direct routes and reload, 404, CV, contacts, gallery, language/theme,
transitions to Creative and Signal Lab, metadata and asset loading. Confirm the deployment
branch and previous-deployment rollback in Vercel rather than relying on an old
handoff. Publishing is a separate owner-authorized action.

## Images and performance

`npm run optimize:images` creates raster derivatives and writes public assets.
Home preloads share responsive portrait sizes with React. Public case routes preload
the case JavaScript while gallery screenshots load as they approach the viewport.
Profiling commands and measurement limits are in the
[performance audit](docs/audits/audit-and-optimization-plan.md#локальные-замеры).

## Ownership and license

AI tools assisted implementation, review and documentation. Product direction,
project claims and release acceptance remain the owner's responsibility.
The implementation code uses MIT; visual identity, written content, CV, photos
and project media are excluded from reuse. See [LICENSE](LICENSE).
