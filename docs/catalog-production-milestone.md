# Industrial catalog and production graph milestone

2026-12-24/25. Development branch only. Main unchanged.

## Lossless baseline
The four files under prototype/catalog preserve all six original D fields: R, N, I, roots, market and version. 3,849 recipes and 19,282 named types; the source reports June 2024. CI deep-compares against the embedded source and validates every recipe reference. Names/base-price data are not live market quotes.

## Current SDE audit
Run [51690118908](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51690118908) retrieved the official release 20261217T111834Z, build 3857798. Of the 3,849 old blueprint/activity/product keys, 3,769 match material quantities/output/time; 80 differ; none absent from the comparable single-output set. 5,050 single-output activities, one zero-duration activity excluded. 1,192 product IDs not in legacy; this is not proof that those items are published, obtainable or suitable for user manufacturing. Helium Fuel Block and Rifter match. Source: https://developers.eveonline.com/docs/services/static-data/.

Candidate generation reads blueprints and types from the same release, retains distinct variants, publication flags and quarantine for dangling type references. Public CDN redirects are allowed without credentials; authenticated ESI requests still forbid redirects. The first audit exposed a public CDN redirect and a zero-duration activity. The candidate audit also exposed missing referenced types; the candidate keeps their raw recipe records in quarantine and prevents them from entering the usable set. Candidate files are not automatically activated, and the old catalog is not overwritten. Check the latest artifact workflow for status.

## Production engine
catalog.ts validates identifiers, material references and recipe records, then supports searchable product selection. production.ts traverses explicitly selected component recipes, aggregates common demand, consumes available intermediate components before expanding the remaining production, and rounds per actual job split. Inputs include explicit ME, TE and max runs per job; reactions require zero blueprint ME/TE. No facility/skill/rig multipliers, no invention/blueprint ownership, no install costs, no time scheduling, no assumption that the legacy BPC hint equals actual copy availability. Unknown/stale/wrong-station stock blocks definitive copy. Owned array includes all consumed physical items including leaf inputs, so any later accounting adapter must not count leaf stock again from the purchases rows.

CI run [51689841526](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51689841526): typecheck, all engine/SSO/catalog scripts and five Chromium scenarios passed. Catalog checks cover all extracted records, Helium and Nitrogen fuel blocks, Rifter, shared intermediate stock, job splitting and invalid inputs. Follow-up changes to the live data audit and exact job duration calculation require their own commit-specific CI results. The new production engine is still separate from the single-product React UI. No real ESI credentials, browser sessions, or production changes. No independent external model review.

## Next
Validate candidate and choose published/usable variants without guessing BPO/BPC ownership; integrate into Design and saved plan intent. Add price and cost sources with unknown values explicit, facility/character modifiers, full blueprint planning and accounting. Then wire PI and ice into shared remaining requirements.
