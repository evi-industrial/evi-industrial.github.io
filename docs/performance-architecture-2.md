# Performance Architecture 2.0 — synchronization and calculation boundaries

## Objective
Keep Design, Planetary and Results responsive independently of ESI response times. Preserve exact industrial arithmetic, purchase accounting, project history, saved plans, authorization and inventory isolation. Do not add another framework or backend before measuring a genuine bottleneck.

## Data flow
- Existing catalog and local workspace provide static recipes and saved intent.
- ESI clients share one origin-wide admission budget: four concurrent lanes, 150 ms start spacing, backoff and cross-tab locks. Inventory outranks market/industrial dependencies, which outrank colony details and optional metadata. Aging prevents starvation.
- Private observations remain in the existing encrypted vault. Account changes invalidate the authorization epoch. Inventory snapshots include the catalog release and exact selected character set. Server expiry and local display retention are separate.
- The inventory store publishes a complete validated batch, never partial pages. Normal reload may reuse a retained observation. Expiry changes local confirmation state without initiating a download. An inventory refresh requests only stock quantities, subject to server freshness. Market updates value existing stock without downloading its quantities.
- Skills, blueprints, jobs and colony lists hydrate as a batch; subsequent completions are coalesced. Colony production data does not wait for optional names. Visiting another tab does not cancel the mounted colony sync.
- Warm quotes publish a coherent revision together; cold quotes can arrive progressively. Existing prices remain visible during revalidation.

## Financial safeguards
There is one canonical verified allocation and calculation path. Inventory expiry invalidates verified stock, not its last-recorded display. A separate read-only counterfactual can pass the retained quantities to the same allocation and financial functions for an explicitly labelled Estimated Profitability hero. Only summary amounts leave that path. It cannot create a shopping list, confirm purchases or reservations, apply a PI forecast, write history, or update project completion. If any other economic input remains unknown, no complete estimate is shown. PI savings remain a separate cash forecast, not received inventory or guaranteed economic profit.

## Observed validation, first block
Candidate 555c01fb0b63fc7b477f5bafc35143a11cfc63d2; run 52168653533:
- TypeScript, engine and build passed; 62 browser tests passed.
- Synthetic browser benchmark: cold first result 1043 ms; cold full result 1974 ms; warm 205 ms; edit 11 ms; no long tasks recorded in that run; 11 cold network requests, zero warm requests.
- Mocked authenticated warm inventory: 342 ms and 359 ms; zero asset calls after reload.
- Synthetic 20 requests at 80 ms each: serial 1628 ms; four concurrent 402 ms. These are not measurements of live ESI latency.
- Published to Next only at main commit 4c942f83cc7bb1da7961e23c0d92bcd736b76577 after confirming the tested artifact and restricting the changed paths to next/.

## Second block
Counterfactual financial display and independent refresh regression tests, plus a 62-request synthetic queue workload (9 inventory, 44 colony, 9 metadata). Candidate ff1bcb82257fabd2a3199b1e0f211c793bdf75f9; CI run 52170088900. CI and staging passed; 62 browser tests passed. Warm opening 256 ms, warm inventory 397–410 ms, edit 12 ms, zero warm asset requests. Cold first result 1147 ms; full result 2113 ms. One 51–54 ms long task was recorded. Simulated 62-request queue: all completed, zero failures, no pending work. Published exclusively to Next at commit ab173b52bfb0fd0a858d0681bf5d265a3714b99b. The production root remains on 39eac4c13fffb53b002acadeb362e3be92ce893b. Public delivery of the new artifact and live authenticated responsiveness remain unmeasured.

## Remaining work / limits
This is an incremental local-first refactor, not a completed universal data store. No live authenticated benchmark across nine characters and 44 colonies has yet been performed. The representative queue test is not a full browser workload. Blueprint/job validity and PI forecast validity remain governed by server freshness; an old PI forecast is not promoted to confirmed on expiry. General refresh remains explicit; browser reload shortcuts cannot reliably be distinguished. Measure actual request counts, queue wait, rendering, storage hydration and recalculation before expanding the architecture.

## Release and rollback
Stage only the exact successful CI artifact, compare its manifest and verify that the publishing commit touches only next/. Preserve the root entry and root assets. For rollback, stage the previous verified Next artifact on top of the current production branch and repeat the scope check. Never force-push or restore the entire branch just to roll back Next. Production promotion is a separate user-approved action.
