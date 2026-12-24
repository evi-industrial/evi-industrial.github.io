# First engine extraction — Helium Fuel Block
2026-12-24. Isolated prototype; not wired into the production application.
 
## Run
With Node 22.16 and TypeScript 5.8.3 (versions used in the verified local run):
```sh
cd prototype
tsc --noEmit --strict --target ES2022 --module nodenext --allowImportingTsExtensions engine.ts helium.ts engine.test.ts
node --experimental-strip-types engine.test.ts
```
Strict type check passed and 20 explicit assertions passed. GitHub source blob hashes matched the locally tested files. The legacy index.html was unchanged. No live ESI, browser, React, independent model review or production deployment was performed.

## Scope
The recipe was extracted from the baseline catalog and cross-checked against https://everef.net/types/4315 (40 units per run, all nine base inputs). The embedded catalog reports June 2024; do not infer that all its recipes are current. CCP now exposes the SDE over HTTP: https://developers.eveonline.com/docs/services/static-data/ and https://developers.eveonline.com/blog/the-sde-over-http-static-data-dynamically. Investigate a version-pinned SDE refresh with ETag support before expanding the extraction; record release/version and avoid mixing releases.

This first engine handles direct requirements at ME only, one station snapshot, item aggregation, remaining quantities, copy, elementary sale channels and a simplified ledger. It uses integer hundredths of ISK, not floating-point money; the ROI is truncated to basis points. Rates are test inputs, not verified current rates. No claim of full EVE rounding/fee parity: validate fee floors and rounding before integration. Facility and rig bonuses, historical acquisition costs, BPO/BPC and job splits, multi-project reservation, PI, logistics, purchase fees, manual pricing, snapshot completeness/aging and actual ESI mapping are still pending. A confirmed inventory input is assumed complete within its declared scope; callers must verify that scope. This prototype must not be connected to production until those boundaries are implemented.

## Next gate
Reuse this same engine in a minimal vanilla and React UI, compare build size, measured response, maintainability and persistence/SSO compatibility. Do not migrate the production UI yet. Use the existing migration audit queue and reconcile new rules into AGENTS.md rather than duplicating them.

## Interaction and rendering spike — 2026-12-24

Added `interactions.ts`, `interaction.test.ts`, `compare.ts`, `compare.html`. Both rendering adapters use the same engine and view description; this isolates renderer behavior, but is not an idiomatic modern React vs optimized native benchmark.

- One click copies names/precise quantities; no inline copy icons. Editable price single-click waits 320 ms; double-click cancels the pending copy and opens the editor. Enter copies via button keyboard behavior; F2 edits; Escape cancels. The delay is provisional: validate slow double-clicks, touch, clipboard user-activation/permissions and accessible focus in supported browsers. Computed values are not editable.
- Explicit per-item manual price > Settings > automatic source. Zero is valid; reject negative/malformed values. Manual edits recalculate the same ledger and can be cleared. The prototype represents one plan with a separate localStorage key; production must implement real per-plan IDs, cross-page shared state, durable overrides and storage failure feedback. No real ESI input or multi-project integration here.
- Local Node 22.16: previous 20 engine assertions re-run; 16 new interaction assertions passed. Strict TS 5.8.3 compilation for the browser sources passed.
- Chromium: both renderers passed DOM-event scenarios for name/quantity/exact-price copy, exclusion of completed materials, double-click without copy, price override zero + recalculated cash, storage write, restore, F2, invalid price with editor focus, Escape and runs recalculation; no page errors in the executed scenarios. A focus bug after invalid submit was found and corrected.
- Environment cannot resolve npm registry and Chromium navigation to the test server was blocked by administrator. DOM tests used injected compiled JS, local React 16.0.0/ReactDOM 16.0.1 assets, and mocked clipboard/storage. Actual system clipboard, real reload persistence, supported React/Vite versions, build size, network/startup, keyboard/touch browser matrix and production SSO remain unverified. No framework decision or production deployment.

To reproduce the isolated logic and browser compile locally:
```sh
cd prototype
node --experimental-strip-types engine.test.ts
node --experimental-strip-types interaction.test.ts
tsc --strict --target ES2022 --module ES2022 --moduleResolution bundler --rewriteRelativeImportExtensions --outDir web compare.ts engine.ts helium.ts interactions.ts
```
For this legacy comparison spike only, copy compare.html into web/ and supply compatible React/ReactDOM UMD scripts in web/vendor/react.js and react-dom.js; serve locally and open compare.html?renderer=vanilla or ?renderer=react. Do not ship these old libraries. Next: implement and measure the modern React/Vite variant with supported dependencies on a suitable environment; compare equivalent behavior and check real browser/storage/SSO separately. The current HTML loads both test libraries, so it is not appropriate for bundle-size comparison.

## Modern React gate and first Settings/ESI boundaries — 2026-12-24

Verified on GitHub Actions run [51624750003](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51624750003), commit `23fa114cb421f09c3623452e96420849e49a466c`. React/ReactDOM 19.3.1, TypeScript 5.9.3, Vite 7.3.8, Playwright 1.66.1. Typecheck, build, 49 engine/interaction/reservation assertions and both Chromium browser scenarios passed. Browser cases exercised actual browser clipboard and localStorage, including reload. No live ESI.

| Metric (single exploratory run) | Native | React |
|---|---:|---:|
| Startup | 88 ms | 75 ms |
| Median interaction (10 updates) | 6 ms | 7 ms |
| Loaded JS, gzip | 5,576 bytes | 76,123 bytes |

Decision: proceed with React for maintainable staged UI, TypeScript engines independent of renderer, Vite build. These are tiny-prototype timings, not proof of production performance or of React being faster. Modern adapter still reuses the comparison view and synchronous rendering for parity; actual app should use normal React components. Direct dependency versions pinned after this run; a committed transitive lockfile is still pending. Workflow is scoped to the development branch, read-only repository permissions, no deploy step.

Additional modules added and exercised locally with fixtures:
- `reservations.ts`: ordered project reservation and observed changes across matching station/scope. 13 assertions. Never interpret observed deltas as purchase history.
- `accounting.ts`: explicit paid lots, outstanding purchases, opportunity value and paid/pending expenses. 13 assertions. Lots are assumed already assigned and reconciled; they never add physical inventory. Actual purchase prices remain fixed. Reject duplicate IDs and impossible allocations. Totals are unavailable when necessary inputs are unknown. Not a full EVE fee engine.
- `esi-inventory.ts`: 18 assertions. Accept only complete, fresh, internally consistent pages for selected characters and station; reject duplicate asset IDs, incomplete pages and expired caches. Distinguish time observed from oldest data source. Implements loose personal hangar scope only, excludes containers, singleton/blueprint items, corp assets; no network transport or token access. See https://developers.eveonline.com/docs/services/esi/pagination/x-pages/ and https://developers.eveonline.com/docs/services/esi/best-practices/. Transport must provide actual verified headers and scope; do not assume all ESI endpoints expose all headers.
- `settings.ts`: 13 assertions. Typed defaults (Jita Buy both directions) and read-only preview of legacy station/language/basic plan intent. Original storage untouched; no vault reads, no activation, no guessing unconverted prices, recipes, PI, costs or history. Not a complete migration.
- Total: 93 local deterministic assertions across six test files; latest CI runs the same suite plus browser scenarios. Check the commit-specific run before claiming remote success.

Next work: production-quality shared state and normal React components, complete versioned storage migration and authenticated ESI transport with pagination/retry/cache handling, full catalog and blueprint/fee parity. Preserve the legacy site until release gates pass, including real-account SSO and data checks. No production changes made.

## Integrated React Design/Dashboard/Settings slice — 2026-12-24

Added `app.html` and `app/`: ordinary React components, shared calculation model and CSS. Includes actual item image URLs from the EVE image service (product 4247, blueprint 4315, nine material type IDs); 48px product and 26px row images. Each label is copyable without a duplicate copy icon; missing images use a reserved fallback. This is a development-only UI with one fixture recipe, not a replacement for main.

Runs, ME and TE are compact controls. ME changes material requirements; TE changes base blueprint job duration from the catalog's 900 seconds/run (no skills/structure/rigs, no multi-job scheduling). Design and Dashboard share one ledger, including manual-price overrides, missing inventory state and sales-channel fees. Settings here is a simulation control page, not a real ESI login or station manager. Draft persistence uses a separate development key; unreadable data is preserved, not overwritten.

First integrated compile and Chromium run [51629731089](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51629731089) succeeded (three browser scenarios including the two renderer comparisons). CDN images were stubbed to check correct type URLs and layout presence; live CDN availability and subjective visual quality are not yet verified. Follow-up tests add a corrupt-draft preservation scenario and 14 deterministic shared-model assertions; see CI for commit `abae48635001239e84332b02622c17049f83c7f4`. No production deployment, no real ESI access. Remaining: complete production Settings/ESI transport, catalog, facilities/blueprint and job calculation, saved/active plans, PI and ice. 
