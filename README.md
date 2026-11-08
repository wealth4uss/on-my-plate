# On My Plate

A little less wondering what to eat. A local-first personal meal planner built with React, TypeScript, Vite, Tailwind CSS, and Lucide icons.

## Run locally

Requires Node.js 22.12+ (Node 24 recommended).

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

```sh
npm test          # Date/storage unit tests and complete UI flow tests
npm run typecheck # Strict TypeScript checks
npm run build     # TypeScript checks and static production build
npm run preview   # Serve the production build locally
```

## What it does

- A compact Overview with today’s summary, the next planned meal, a weekly glance, and real planning counts.
- Seven routes: `/`, `/planner`, `/breakfast`, `/lunch`, `/dinner`, `/snacks`, and `/settings`. The planner supports Today, Week, and Month views, plus shareable date/view URLs.
- Dedicated category pages with today’s meals, grouped upcoming plans, and searchable ideas drawn from meals you have already added.
- Breakfast, lunch, dinner, and snacks, with a name, date, and optional personal note.
- Add, edit, move, copy to another date, repeat on selected calendar dates (including a next-week shortcut), delete, and undo the most recent deletion while its notification is visible.
- Immediate localStorage persistence after each saved meal change, with cross-tab updates.
- Validated, versioned JSON backup download and restore. Restoring explicitly replaces the current plan, with an Undo action.
- Corruption recovery that keeps unreadable original data until an explicit recovery action; storage failures retain the working plan in memory and offer export.
- Local device dates, midnight rollover, leap years, and month/year boundaries.
- Responsive layouts, native accessible dialogs, keyboard tabs and focus restoration, and reduced-motion support.
- A collapsible desktop sidebar and compact mobile navigation with a Meals category sheet.
- Complete Light, Dark, and System appearance preferences. System is the default; a synchronous theme bootstrap prevents wrong-theme flashes.

The app starts empty. It contains no demo meals, network integrations, backend, authentication, analytics, or AI features. Fonts and icons are served locally or supplied by the device; no external requests are needed by the production app.

## Data and backup

Meals are saved under `on-my-plate:meals:v1` for the current browser and origin. They do not sync across devices, ports, browser profiles, or private browsing sessions. Clearing browser data removes this plan. Download a JSON backup to move it or keep a durable copy.

The redesign preserves the existing meal storage key, version, schema, and meal IDs. No data migration or reset occurs. Theme preference uses the separate `on-my-plate:theme:v1` key. All routes read and update one shared plan. Settings contains **Export data** and **Import data**; importing shows a read state before the confirmation.

Backups use `{ "version": 1, "exportedAt": "…", "meals": [...] }`. Restore validates the entire file before changing anything, accepts version 1 envelopes or raw meal arrays, and rejects duplicate IDs, invalid dates, and unsupported categories. Files are limited to 10 MB. Meal names allow 200 characters and notes 5,000 characters.

If localStorage is blocked or full, a persistent notice identifies the unsaved state. Changes remain usable in the current tab, and can be downloaded. Corrupt originals can be downloaded separately before starting fresh or restoring.

## Structure

`src/App.tsx` coordinates the application shell and actions. `src/pages` contains the Overview, Planner, category, and Settings pages. `src/components` contains reusable meal cards, the editor, repetition calendar, and native dialog. `src/hooks` isolates shared persistence, theme preferences, device dates, and browser routing. `src/lib` holds independent date and validated persistence utilities. `tests` covers data safety, routes, theme loading, and complete user workflows with Vitest and Testing Library.

`npm run build` outputs a fully static application to `dist/`. `vercel.json` includes the [documented Vite SPA fallback](https://vercel.com/docs/frameworks/frontend/vite#using-vite-to-make-spas) so direct links and refreshes on the new routes work after a future approved Vercel deployment. No backend, environment variables, or paid API is required.

Browser QA uses Chrome responsive emulation at 375px, 768px, 1024px, and 1440px with both light and dark appearances. Physical iPhone/Safari verification remains a manual follow-up. Data is local to the browser; clearing browser data or closing a private browsing session can remove it. Meal ideas are derived from existing records, so removing every occurrence of a meal also removes its reusable idea. Meals have dates and categories, not exact times; the next planned meal uses date and category order.
