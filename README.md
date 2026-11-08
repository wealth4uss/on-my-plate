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

- Today, Monday–Sunday weekly planning, and a monthly calendar with date details.
- Breakfast, lunch, dinner, and snacks, with a name, date, and optional personal note.
- Add, edit, copy to another date, repeat the following week, delete, and undo the most recent deletion while its notification is visible.
- Immediate localStorage persistence after each saved meal change, with cross-tab updates.
- Validated, versioned JSON backup download and restore. Restoring explicitly replaces the current plan, with an Undo action.
- Corruption recovery that keeps unreadable original data until an explicit recovery action; storage failures retain the working plan in memory and offer export.
- Local device dates, midnight rollover, leap years, and month/year boundaries.
- Responsive layouts, native accessible dialogs, keyboard tabs and focus restoration, and reduced-motion support.

The app starts empty. It contains no demo meals, network integrations, backend, authentication, analytics, or AI features. Fonts and icons are served locally or supplied by the device; no external requests are needed by the production app.

## Data and backup

Meals are saved under `on-my-plate:meals:v1` for the current browser and origin. They do not sync across devices, ports, browser profiles, or private browsing sessions. Clearing browser data removes this plan. Download a JSON backup to move it or keep a durable copy.

Backups use `{ "version": 1, "exportedAt": "…", "meals": [...] }`. Restore validates the entire file before changing anything, accepts version 1 envelopes or raw meal arrays, and rejects duplicate IDs, invalid dates, and unsupported categories. Files are limited to 10 MB. Meal names allow 200 characters and notes 5,000 characters.

If localStorage is blocked or full, a persistent notice identifies the unsaved state. Changes remain usable in the current tab, and can be downloaded. Corrupt originals can be downloaded separately before starting fresh or restoring.

## Structure

`src/App.tsx` coordinates views and saved state. `src/components` contains meal cards, the editor, and the shared native dialog. `src/lib` holds independent date and validated persistence utilities. `tests` covers data safety and user workflows with Vitest and Testing Library.

`npm run build` outputs a fully static application to `dist/`. No deployment has been configured or performed.
