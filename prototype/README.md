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
