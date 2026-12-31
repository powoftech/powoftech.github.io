# powoftech.github.io

Phuong Dang's personal website: a quiet, Apple-editorial profile with large typography, direct social links, and a unified email and social section. Built with React, TypeScript, Vite+, and plain CSS.

## Run locally

```sh
vp install
vp dev
```

## Validate and build

```sh
vp check
vp test
vp run build
vp preview
```

With the preview server running, optional browser and Lighthouse audits are available:

```sh
pnpm exec playwright install chromium
vp run audit:browser
vp run audit:performance
```

Run the performance audit without other Chromium workloads for consistent results. Audit reports and screenshots are written to the ignored `artifacts` directory.

## Edit the profile

- Identity and social destinations: `src/content/profile.ts`
- English and Vietnamese content: `src/content/en.ts` and `src/content/vi.ts`
- Palette and semantic theme tokens: `src/styles/tokens.css`
- Page composition: `src/app/App.tsx`

Translations share a typed message schema. Keep both locale files in sync; the test suite also checks their key parity.

## Preferences

English and Auto theme are the defaults. Language and explicit theme choices are stored locally in the browser; no analytics, cookies, or remote preference service are used. Auto follows the operating system color scheme. Motion respects the reduced-motion setting. The Connect section includes clipboard-backed email copying with accessible success and failure feedback; the email link always remains available. Essential identity, email, and social links remain available without JavaScript.

## Deployment

`.github/workflows/deploy.yml` validates and deploys the `dist` directory to GitHub Pages after pushes to `main`. In the repository settings, choose **GitHub Actions** as the Pages source.

## Typography and icons

Typography uses the Apple system font stack with native system-sans fallbacks on other platforms, so no font downloads are needed. Interface and brand icons use Tabler Icons.
