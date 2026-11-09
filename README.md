# On My Plate

A little less wondering what to eat. An iPhone-first personal meal planner with a warm tomato accent, system typography, light/dark appearance, and Today / Week / My Foods navigation. Built with React, TypeScript, Vite, Tailwind CSS, and Lucide. No accounts, backend, external APIs, analytics, or AI integrations.

## Run and check

Requires Node.js 22.12+; the existing Vercel project uses Node 26.

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
npm run preview
```

Development normally runs on http://localhost:5173. Use the production build and preview for service-worker/offline checks; development deliberately does not register a worker. Service workers require HTTPS or trusted loopback. A phone's HTTP LAN address is not an equivalent secure context.

## The daily experience

- **Today** (`/`): current device date, previous/next day and date picker, breakfast/lunch/dinner, optional snacks, direct Add, edit, Swap, copy, move, repeat, delete and Undo. Existing meals are immediately visible.
- **Week** (`/planner?view=week`): Monday–Sunday navigation, real meals grouped by day, simple swapping, and **Plan my week**. Planning fills only empty categories from selected favourites; existing meals stay intact. The resulting additions can be undone.
- **My Foods** (`/meals`): searchable grouped food choices, Breakfast/Lunch/Dinner/Snacks, durable favourites, and custom foods. The curated food catalogue supplies options; no foods are preselected and no sample meals are inserted into a plan.
- **Suggest for today** creates temporary proposals from selected favourites. **Keep** saves a proposal as a real meal. Saved meals are protected from regeneration. Swapping a saved meal preserves its ID, date, category, and personal note.
- **Settings** (`/settings`, from the header): Light/Dark/System appearance, export/import backup, and app installation/offline status.

Dedicated `/breakfast`, `/lunch`, `/dinner`, and `/snacks` pages remain available through My Foods. Existing Day/Month planner deep links and the default `/planner` route remain compatible. New main navigation opens the Week view. All screens share one real plan; no monthly calendar is added to the primary navigation.

Sheets provide visible dismissal and save actions, protect unsaved drafts, follow the visual viewport when the keyboard appears, and restore focus and page scrolling. Floating tabs respect device safe areas. Controls support keyboard navigation and reduced motion.

## Storage and backups

Existing meals retain the exact `on-my-plate:meals:v1` storage key, version, schema, and IDs. Theme preferences retain `on-my-plate:theme:v1`. Favourites and custom foods use the separate `on-my-plate:foods:v1` key. No automatic migration or clearing of existing meals occurs.

Changes save locally after each confirmed action and valid changes synchronize across tabs. Browser profiles, origins, ports, devices, Safari, and installed iPhone apps do not automatically share this storage. Clearing site data can remove it; keep backups.

Settings → **Export data** downloads a version 1 meal backup with optional `foods` metadata containing custom foods and favourite IDs. **Import data** validates the entire file before replacement confirmation. Old version 1 meal backups and raw meal arrays still work and leave the food library unchanged. Earlier app versions can read the meal portion of new backups. Undo restores the previous plan and, when included, the previous food library.

Files are limited to 10 MB. Meal names support 200 characters, notes 5,000. Corrupt saved bytes remain protected until explicit recovery; download the original before replacing them. If storage is unavailable/full, current data remains usable in memory and persistent notices offer backup. Meal and food stores use two localStorage writes rather than a transaction: a partial disk failure is shown, the current in-memory data remains exportable, and PWA updates are blocked until addressed.

## PWA and offline use

The production build generates a versioned `/sw.js`, precaching the exact HTML, hashed JavaScript/CSS, theme script, manifests, icons, and local food photography. Navigation routes and local planning remain available after offline preparation. Meals and foods live separately from the app cache.

A complete new build waits for an explicit Update action. Update checks run at registration, appropriate focus/reconnection events, and hourly while visible. Open editors, confirmations, food sheets, and unsaved storage errors block reloads; the permission is checked again at activation. Older caches remain while other windows may need them. Cleanup removes only obsolete app caches, never local meal/food storage.

Compatible browsers expose an install button only when a real install prompt is available. On iPhone use Safari → Share → Add to Home Screen, keeping **Open as Web App** enabled when shown.

Safari's localStorage is not copied into or shared with an installed iPhone Home Screen app. Export in Safari, then import inside the installed app. This separation was observed in an iOS 26.5 simulator and is documented by [WebKit](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/). Physical-device, Files-provider, and offline-relaunch checks remain separate from simulator and automated evidence.

## Source and release

`src/App.tsx` coordinates real state and actions. `TomatoPlanner`, `TomatoFoods`, and `FoodDialogs` implement the approved production design; the existing editor and date utilities remain shared. `useMeals` and `useFoods` isolate persistence. `fullBackup.ts` preserves backwards compatibility. `scripts/pwa.ts` generates the worker. All photography is local, with source credits in [docs/FOOD-IMAGES.md](docs/FOOD-IMAGES.md).

The original isolated design study remains in `design-preview/` with its own [instructions](design-preview/README.md), separate origin, and memory-only sample data. It is not the production entry point.

`npm run build` produces static `dist/`. The existing GitHub/Vercel integration deploys `main` to https://on-my-plate-six.vercel.app. `vercel.json` supplies SPA deep-link fallback and worker/manifest cache headers. No environment variables or paid services are needed. Production release requires explicit user authorization.
