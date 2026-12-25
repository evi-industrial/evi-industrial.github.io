# Industrial efficiency, blueprint capacity and installation milestone

Development only, 2026-12-24 (Puerto Rico local time). Previous public Jita browser fix verified by CI run 51695176294.

## Implemented and verified
- industry.ts: integer parts-per-million reductions, multiplicative ME/TE/structure/rig and basic Industry (4%/level), Advanced Industry (3%/level), Reactions (4%/level). Material minimum one per run, intermediate rounding to hundredths before ceiling. Per-job time estimates, not a parallel schedule. Other recipe-specific skills are not automatically resolved.
- Installation ledger uses unreduced recipe material quantities times CCP adjusted price, system-index component modified separately from facility/SCC/alpha/additional charges. Rates explicitly supplied; unknown blocks calculation. Monetary estimates use ISK cents and per-component rounding, still require comparison to the game client. Do not interpret example rates as character/facility facts.
- Blueprint planner distinguishes BPO, BPC and formula assets; capacity limited by actual copy runs, selected station, available status and explicit job cap. No claim of real blueprint ownership or multi-project blueprint reservation; isolated engine only. No automatic 30-day cap, research, copy or invention integration yet.
- PublicIndustry reads public /markets/prices/ and /industry/systems/, no credentials, cached until expiry. Run 51697391264 returned 16,427 adjusted prices and 5,485 systems, including Jita manufacturing index. Live response verified in Node; Chromium profile tests use mocked endpoint data.
- Settings manual profile is scoped to selected recipe variant, not a global blanket rig bonus. Manual effective bonus values and base skill levels feed canonical demand for the draft and all saved active plans. Per-job cap splits jobs and rounding. Explicit manual installation override takes precedence over the computed estimate. Cost components are a breakdown of the same ledger expense, not extra charges. System ID is manually supplied in this development UI; index falls back to public data unless overridden. No verified structure discovery or ESI character skill integration yet.

## Verification evidence
Run [51697364377](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51697364377), commit 642e1d02266cec5b768974e494494a47e3b5d9c0: typecheck, all engine scripts, build and seven browser scenarios passed. Profile scenario verified inventory remaining 21,000 -> 20,190, two jobs, cost estimate and SCC disclosure, remove profile restores original requirement. Artifact eim-development-preview ID 17813842175.
Public data smoke [51697391264](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51697391264) passed. All rates in that cost fixture are illustrative.
References: https://www.eveonline.com/fr/news/view/viridian-expansion-notes ; https://wiki.eveuniversity.org/Manufacturing ; https://wiki.eveuniversity.org/Skills:Production ; https://wiki.eveuniversity.org/Skills:Resource_Processing .

## Remaining
Real account/SSO and existing vault migration; real station and character selection; recipe-specific structure/rig and skill verification; full BPO/BPC/formula acquisition and inventory mapping; production graph integration, PI and ice; actual purchase/contract fees, correct real rates, client parity, project history and visual polish. Existing React development preview still has simulated inventory and sale rates. No deployment or independent external review. Original main must remain unchanged.
