# Akbar — Signal Lab

Signal Lab is the previous Creative version, kept as an archive at `/signal-lab/`. It is
an independent React 19 / Vite / TypeScript app in this repository.
It uses GSAP ScrollTrigger, Lenis and a custom WebGL fragment shader. Business
provides the conventional portfolio; Signal Lab presents the same engineer through
motion and atmosphere. The current Creative is static and lives in `public/creative/`.

## Experience

- Desktop starts at 901 px. Below it, a Russian access gate links back to Business.
  The lazy desktop module, GSAP, Lenis and WebGL are not loaded by the mobile gate.
- Desktop content is English. Reduced motion uses a vertical case list and disables
  the shader, custom cursor, smooth scrolling and animated reveals; live preference
  changes are handled too.
- Three quick logo clicks on the Business home page open the version chooser.
  Production links use the current origin; dev uses Business port 1618 and
  Signal Lab HTTPS port 2618.
- Visual references: [specia1ne](https://specia1ne.com/),
  [stabondar](https://www.stabondar.com/), [otsuka-air](https://otsuka-air.jp/).

## Develop and release

Use Node.js 24. From the repository root:

```bash
npm --prefix signal-lab ci
npm --prefix signal-lab run dev
```

`npm run dev` from the repository root runs both apps on Linux/macOS. Build or lint Signal Lab alone with
`npm --prefix signal-lab run build` / `npm --prefix signal-lab run lint`; a standalone
build does not refresh the root embed.

For deployment, run `npm run build:signal-lab` from the root on Linux/macOS. It builds
with `VITE_BASE_URL=/signal-lab/` and `VITE_BUSINESS_URL=/`, then replaces
`public/signal-lab/`. Include that output with its source changes. Root
`check:signal-lab-drift` rebuilds and compares without refreshing the embed.
See the [root build and checks](../README.md#build-and-embed) for the full pipeline.

## Data and configuration

`signal-lab/vite.config.ts` injects only the Signal Lab cards selected by the Business
catalog at build time, in publication order. `src/siteData.ts` owns Signal Lab
presentation and local cards such as This Lab. New public cases need both a
catalog entry and Signal Lab copy. Rebuild the embed when publication changes.
Lumingo is currently hidden.

`VITE_BUSINESS_URL` overrides the return destination; `VITE_BASE_URL` controls the
asset base. Their defaults and deployment limits are in the
[root README](../README.md#configuration-and-release).
