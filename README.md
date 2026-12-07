# On My Plate

A little less wondering what to eat. An iPhone-first personal meal planner with a warm tomato accent, system typography, light/dark appearance, and Today / Week / My Kitchen navigation. Built with React, TypeScript, Vite, Tailwind CSS, and Lucide. No accounts, backend, external APIs, analytics, or AI integrations.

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
- **Week** (`/planner?view=week`): Monday–Sunday navigation, saved meals and seven days of ingredient-based suggestions. **Plan my week** fills suggestion slots without rewriting existing meals. Recipes rotate to reduce repetition; limited kitchens may need repeats. Generation has Undo.
- **My Kitchen** (`/meals`, preserving the existing route): search a Nigerian-first catalogue of 53 ingredients, add custom ingredients by name, select availability, mark items unavailable, or remove them with Undo. Built-ins remain searchable for re-adding. Ingredients never require a meal category or quantity.
- **Today** automatically matches 30 curated local meal ideas to available ingredients. Ready meals and meals missing essentials have separate states; every missing required ingredient is listed. Optional extras never block readiness. **Keep** saves a ready suggestion as a real meal. Individual suggestions can be swapped, including clearly labelled ideas needing more ingredients. Swapping a saved meal requires a ready option and preserves its ID, date, category and note.
- **Settings** (`/settings`, from the header): Light/Dark/System appearance, export/import backup, and app installation/offline status.

Dedicated `/breakfast`, `/lunch`, `/dinner`, and `/snacks` routes remain available. Existing Day/Month planner deep links and the default `/planner` route remain compatible. New main navigation opens the Week view. All screens share one real plan; no monthly calendar is added to the primary navigation.

Sheets provide visible dismissal and save actions, protect unsaved drafts, follow the visual viewport when the keyboard appears, and restore focus and page scrolling. Floating tabs respect device safe areas. Controls support keyboard navigation and reduced motion.

## Storage and backups

Existing meals retain the exact `on-my-plate:meals:v1` storage key, version, schema, and IDs. Theme preferences retain `on-my-plate:theme:v1`. The previous favourites/custom-food library remains untouched in `on-my-plate:foods:v1`. A new `on-my-plate:kitchen:v1` store saves inventory, custom ingredients and recipe proposals. A migration notice explains that previous foods and plans are preserved: raw ingredients are never inferred from old meal names. No existing meals are cleared or rewritten. Inventory is availability-based; planning never consumes it.

Changes save locally after each confirmed action and valid changes synchronize across tabs. Browser profiles, origins, ports, devices, Safari, and installed iPhone apps do not automatically share this storage. Clearing site data can remove it; keep backups.

Settings → **Export data** downloads a version 1 meal backup with optional `foods` metadata retaining the previous library and `kitchen` metadata containing inventory and suggestions. **Import data** validates the entire file before replacement confirmation. Old version 1 meal backups and raw meal arrays still work and leave both the previous food library and kitchen unchanged. Earlier app versions can read the meal portion of new backups. Undo restores the previous plan and, when included, the previous food library and kitchen when included.

Files are limited to 10 MB. Meal names support 200 characters, notes 5,000. Corrupt saved bytes remain protected until explicit recovery; download the original before replacing them. If storage is unavailable/full, current data remains usable in memory and persistent notices offer backup. Meal, previous food-library and kitchen stores use separate localStorage writes rather than a transaction: a partial disk failure is shown, the current in-memory data remains exportable, and PWA updates are blocked until addressed.

## PWA and offline use

The production build generates a versioned `/sw.js`, precaching the exact HTML, hashed JavaScript/CSS, theme script, manifests, icons, and local food photography. Navigation routes and local planning remain available after offline preparation. Meals, ingredients and the bundled recipe catalogue work without a network. Local data lives separately from the app cache.

A complete new build waits for an explicit Update action. Update checks run at registration, appropriate focus/reconnection events, and hourly while visible. Open editors, confirmations, ingredient and recipe sheets, and unsaved storage errors block reloads; the permission is checked again at activation. Older caches remain while other windows may need them. Cleanup removes only obsolete app caches, never local meal, food-library or kitchen storage.

Compatible browsers expose an install button only when a real install prompt is available. On iPhone use Safari → Share → Add to Home Screen, keeping **Open as Web App** enabled when shown.

Safari's localStorage is not copied into or shared with an installed iPhone Home Screen app. Export in Safari, then import inside the installed app. This separation was observed in an iOS 26.5 simulator and is documented by [WebKit](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/). Physical-device, Files-provider, and offline-relaunch checks remain separate from simulator and automated evidence.

## Source and release

`src/App.tsx` coordinates real state and actions. `TomatoPlanner` and `shared/KitchenScreen` implement the mobile interface; the existing editor and date utilities remain shared. `shared/kitchen.ts` is the pure local ingredient catalogue, recipe catalogue and matching engine. `useMeals`, `useKitchen` and the retained `useFoods` isolate persistence. `fullBackup.ts` preserves backwards compatibility. `scripts/pwa.ts` generates the worker. All photography is local, with source credits in [docs/FOOD-IMAGES.md](docs/FOOD-IMAGES.md).

The original isolated design study remains in `design-preview/` with its own [instructions](design-preview/README.md), separate origin and preview-only persisted data. It shares presentation and matching code while using isolated storage keys. It is not the production entry point.

`npm run build` produces static `dist/`. The existing GitHub/Vercel integration deploys `main` to https://on-my-plate-six.vercel.app. `vercel.json` supplies SPA deep-link fallback and worker/manifest cache headers. No environment variables or paid services are needed. Production release requires explicit user authorization.

## Kitchen scope and verification

Matching checks availability, not quantities, equipment, cooking time or recipe instructions. Custom ingredients are retained and searchable but only known catalogue ingredients can satisfy curated recipes. No recipe is invented for an unknown ingredient. Empty or unrelated inventory offers an honest prompt to add more ingredients; partially matched recipes list what is missing. Photos from the earlier food library are not used to imply ingredients in new recipes.

Automated journeys cover matching, weekly diversity, swaps, availability/removal/Undo, custom items, refresh, legacy data preservation, independent preview storage, full and legacy backup restore, date/year boundaries and PWA cache/update behavior. Physical iPhone, VoiceOver, exact viewport screenshots and offline Home Screen relaunch still require device review for this update. No release is implied by a successful local build.
