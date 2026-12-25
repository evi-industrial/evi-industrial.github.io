# Production ownership and account navigation milestone

Development only, 2026-12-24 Puerto Rico local date.

- Added separately consented blueprint and planetary scopes. Only GET requests. Blueprint pagination must share a revision and expiry; unknown/expired records are not zero. Colony count is a floor for committed planets, not proof of free planets or Omega eligibility.
- Design displays loose matching blueprints for the selected manufacturing character and station, with quantity, ME, TE and copy runs. Physical job availability and shared blueprint reservation still need implementation. No automatic deduction of blueprint costs from these ownership records.
- Compact circular account portrait opens Settings, character name copies naturally, refresh appears only in ESI mode. EVE/local clocks remain. Duplicate station input is hidden in ESI mode. Materials complete status does not claim blueprint/job readiness. Active project Open selects the project inside Dashboard.
- Previous failure of the extended OAuth regression was an ambiguous/missing accessible label on new character controls; fixed labels and tested full mock OAuth with extended scopes, encrypted persistence, colony/blueprint read and skills selection.
- [51705751234](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51705751234): typecheck, engine tests, build and 17 Chromium tests passed. Additional mobile width/navigation regression [51705811147](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51705811147) was pending when this note was authored. No private real account accessed. No screenshot-based visual approval. Production index unchanged.
- The production OAuth client may need its registered scopes updated by its owner before live authorization; existing sessions are not silently migrated or refreshed through the new vault. A real authorization test and safe session transition remain release gates.

Next: read active industrial jobs and reconcile physical blueprint reservations; finish per-plan manufacturing configuration, backup/migration and visual validation. Do not deploy automatically.
