# Production QA — On My Plate

Latest verification: 2026-11-09, tomato interface integration.

## Automated release checks

- `npm test`: **103 tests passed across 11 files**.
- `npm run typecheck`: passed.
- `npm run build`: passed; static Vite output with a generated service worker.
- Offline inventory: all **20 precached resources** exist in `dist/`, including the local food photos, manifests, icons, bundles, and theme bootstrap.
- `git diff --check`: clean.

The suites cover adding/editing/deleting/Undo, move/copy/repeat, local persistence, date and year boundaries, preserved routes/history, old and extended JSON backups, corrupt/unavailable storage, cross-tab changes, theme persistence, dirty-sheet dismissal, simulated keyboard geometry, PWA install/update guards, and worker cache lifecycle.

New production journeys verify favourite selection → temporary proposal → explicit Keep → saved meal; swapping preserves ID/date/category/note; planning a week preserves existing records and avoids duplicate categories; Undo removes exactly the generated additions. Custom foods/favourite IDs survive remount and full backup/restore. A legacy meal-only restore leaves the food library unchanged.

Meal and food persistence use separate localStorage keys, not a durable multi-key transaction. Tests verify validation before mutation, retained in-memory recovery data, export, persistent storage errors, and update blocking. A partial disk failure is not reported as atomic persistence.

## Visual and simulator evidence

The approved isolated preview's Today, Week, and My Foods screens were inspected in both light and dark modes in Safari on an iPhone 17 Pro Max simulator, iOS 26.5. Tab switching, appearance changes, and selecting/applying a breakfast swap were observed.

The integrated production Today screen was inspected in light mode at the iPhone SE (3rd generation) 375px viewport in Safari on iOS 26.5, using the separate local origin http://127.0.0.1:5192. Empty categories, date controls, header actions, and safe-area floating tabs rendered without horizontal overflow. Subsequent simulator automation timed out, so additional integrated visual/keyboard flows are not claimed as manually verified. They are covered only by the automated DOM/viewport checks described above.

Earlier PWA-shell testing in Safari loaded a future-month direct route and saved a meal with its local preview server stopped. Home Screen installation showed the correct app name/icon and standalone safe areas; a Safari-created meal was absent in the installed app, confirming isolated storage. Those earlier shell observations are not a full cold-launch/offline test of every new production screen.

## Remaining device checks

- Physical iPhone Safari and Home Screen installation, software keyboard, Files-provider export/import, and offline close/reopen.
- Integrated light/dark layouts at 390px, 430px, and 440px; complete scrolling and every sheet at 375px.
- VoiceOver, larger text, landscape, and installed-app theme/launch background behavior.
- A live update in an installed app with an open draft and older second window.

Safari and installed iPhone apps use separate local storage. Export in Safari and import inside the installed app; do not assume installation transfers meals. [WebKit storage behavior](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/).

## Deployment

The existing project is `on-my-plate` (`prj_2owhLrF9HGS5bPtJRfsuVeFZcmaF`) on Vercel, connected to `wealth4uss/on-my-plate`. Main-branch Git pushes trigger production builds. The verified production alias is https://on-my-plate-six.vercel.app. Release completion requires a matching commit with production state READY and the expected production alias; record that confirmation in the delivery message.
