# On My Plate — My Kitchen design preview

A separate local preview of **Today**, **Week**, and **My Kitchen**. It shares the application's iOS presentation, local ingredient catalogue and recipe matching engine. All preview data uses its own storage namespace; production data is never read or changed by preview interactions.

## Run locally

From the repository root:

```sh
./node_modules/.bin/vite --config design-preview/vite.config.ts
```

- Today: http://127.0.0.1:5190/#today
- Week: http://127.0.0.1:5190/#week
- My Kitchen: http://127.0.0.1:5190/#foods (the old fragment remains compatible; #kitchen also works)
- Dark: http://127.0.0.1:5190/?theme=dark#foods

The header opens Settings for appearance and preview backup/restore. Appearance now persists in the preview. The preview does not register a service worker or modify the production PWA.

## Features

Add and search Nigerian staples and custom ingredients without choosing meal categories. Tap an ingredient to mark it unavailable; its action sheet also offers removal. Removal has Undo, and catalogue ingredients can always be re-added. Availability is never consumed by a suggestion.

Today automatically shows category-appropriate ideas from the available ingredients. Ready meals and partial matches are clearly separated, with every missing essential listed. Week generates seven days of suggestions with variety where the kitchen allows it. Individual swaps, Keep, manual meal editing and date navigation use the same polished mobile controls as the app.

The local catalogue has 53 ingredients and 30 curated meal ideas. Custom ingredients do not invent new recipes; add known catalogue ingredients to match curated ideas. Recipe matching does not track quantities, cooking instructions or equipment.

## Isolation and migration

New keys:

- `on-my-plate:design-preview:kitchen:v1`: inventory, custom ingredients and recipe proposals.
- `on-my-plate:design-preview:kitchen-meals:v1`: saved meal snapshots.
- `on-my-plate:design-preview:theme:v1`: preview appearance.

Previous `on-my-plate:design-preview:foods:v1` and `on-my-plate:design-preview:plans:v1` bytes remain untouched. Legacy plan snapshots are read into the view when the new meal store does not exist, and copied into the new store on the first confirmed meal change. No old meal name is interpreted as a raw ingredient. A saved empty new plan does not reseed old sample meals. Preview exports include the original legacy data for recovery. Malformed data is protected, and storage failures provide visible feedback and an in-memory session.

Production meal, foods, kitchen and theme keys remain isolated, even if the preview shares an origin. Automated sentinel tests check this after complete user journeys.

## Components and checks

`DesignPreview.tsx` coordinates preview navigation and actions. `useKitchen.ts` explicitly supplies preview keys to the shared storage hook. `useKitchenMeals.ts` preserves legacy snapshots. `shared/KitchenScreen.tsx`, `shared/RecipeSwap.tsx`, `shared/kitchen.css` and `TomatoPlanner` supply presentation. Earlier food-library modules remain for legacy-data validation and recovery; they are not the active My Kitchen screen.

```sh
./node_modules/.bin/tsc -p design-preview/tsconfig.json
./node_modules/.bin/vitest run --config design-preview/vitest.config.ts
./node_modules/.bin/vite build --config design-preview/vite.config.ts
```

Preview build output stays in `design-preview/dist/`. Tests cover ingredient search/add, availability, removal/Undo, refresh, matching, missing essentials, weekly planning/swaps, dirty-sheet dismissal, appearance, corrupt/unavailable storage, legacy snapshots and production-storage preservation.

## Review limitations

The mobile safe-area, visual-viewport, keyboard scrolling, touch targets, focus and reduced-motion rules are implemented. Current native browser automation returned blank Chrome captures, a Safari timeout and an unavailable simulator window during interaction, so this update has no completed fresh mobile screenshot review. Physical iPhone, exact 375/390/430/440px layouts, keyboard and VoiceOver review remain pending. Earlier screenshots of the old My Foods design do not verify this update.

No commit, push or deployment is included.
