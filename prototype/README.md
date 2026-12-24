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
