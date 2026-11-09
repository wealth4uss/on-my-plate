# On My Plate — mobile design preview

An isolated, interactive design study for **Today**, **Week**, and **My Foods**. It uses the project's existing React, TypeScript, Vite, Tailwind, and Lucide dependencies. It does not replace or import the production application.

## Open locally

Run these commands from the repository root, after the existing dependencies are installed:

```sh
./node_modules/.bin/vite --config design-preview/vite.config.ts
```

Open **http://127.0.0.1:5190/**. Direct preview links:

- Today: `http://127.0.0.1:5190/#today`
- Week: `http://127.0.0.1:5190/#week`
- My Foods: `http://127.0.0.1:5190/#foods`
- Start in dark mode: `http://127.0.0.1:5190/?theme=dark#today`

The header Settings button switches appearance while the preview is open. All prototype changes reset on reload.

## Check and build the preview

```sh
./node_modules/.bin/tsc --project design-preview/tsconfig.json
./node_modules/.bin/vite build --config design-preview/vite.config.ts
./node_modules/.bin/vite preview --config design-preview/vite.config.ts
```

The standalone production preview runs at **http://127.0.0.1:5191/**. Build files stay inside `design-preview/dist/`; this does not build or overwrite the main application's `dist/`.

## Isolation

- A separate Vite root, HTML entry point, CSS, TypeScript configuration, and browser origin.
- No production components, routing hooks, meal utilities, theme bootstrap, or PWA plugin are imported.
- No localStorage, sessionStorage, IndexedDB, service worker, authentication, API, or server data integration.
- Sample food, favourite, daily plan, and weekly plan states live only in React memory.
- Navigation uses preview-only URL fragments. All photography is served locally; source credits are in [ASSETS.md](ASSETS.md).

## Components

- `DesignPreview.tsx`: shell, Today, Week, floating navigation, suggestion/keep/swap states, appearance choices, and custom food prototype.
- `FoodsScreen.tsx`: searchable grouped food lists, category controls, and favourite selection.
- `PreviewSheet.tsx`: modal bottom sheet with native focus containment, visible dismissal, backdrop/Escape handling, background scroll locking, and visual-viewport sizing.
- `model.ts`: realistic sample foods and local date helpers.
- `preview.css` and `foods.css`: the warm tomato design system, light/dark surfaces, responsive spacing, safe areas, selected/pressed/focus states, and reduced-motion support.

## Scope and limitations

This is a design prototype. Suggestions cycle through sample foods and selected favourites; they are not a production recommendation engine. Custom foods and plan changes are deliberately temporary. Dates use the device's current date when the preview starts. There is no monthly calendar, backup flow, or installation flow in this preview.

The intended review widths are 375px, 390px, 430px, and 440px. Wider browsers show the same mobile composition alongside a small design-study note. Browser screenshots and emulator testing do not establish physical-iPhone keyboard, safe-area, or VoiceOver behavior; those checks should accompany any future approved integration.

## Review results

Reviewed screenshots of Today, Week, and My Foods in both light and dark themes in mobile Safari on an iPhone 17 Pro Max simulator running iOS 26.5. Verified tab switching, appearance switching, opening the swap sheet, selecting berry oats, and applying the swap to Today. Selected states and meal counts updated visibly.

The final standalone TypeScript check and preview build pass. A SHA-256 comparison of all 59 existing project files confirms no changes since this preview task began. Source and bundle scans confirm no browser storage access or production data keys. All food imagery is local.

The exact 375px, 390px, and 430px device layouts and the software-keyboard flow still need direct verification; responsive rules are implemented for those widths. Physical iPhone, VoiceOver, and larger-text testing remain unverified. These are review limitations, not production integration claims.

Production code, storage, and existing uncommitted changes were outside this preview's scope. No commit, push, deployment, or integration is part of this delivery.
