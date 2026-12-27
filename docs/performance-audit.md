# Performance audit — 2026-12-27
Scope: React/TypeScript application at /next/, not the frozen production entry or legacy storage.
 
## Decisions and invariants
| Area | Action | Reason / preserved behavior |
|---|---|---|
| ESI budget and market queue | Replace two serial queues with four bounded shared lanes | Preserve 150 ms admission interval, rate-limit pause, cancellation, endpoint deduplication, per-character scopes and pagination revision checks. |
| Public market | Hydrate valid retained prices synchronously and batch incremental results | Keep exact reference prices, stale indicators and explicit refresh policy; no new polling. |
| Private data | Fresh encrypted observation cache inside existing account vault | No tokens in public storage; same SDE/scope; account-change epoch and atomic invalidation; expired assets remain unknown. |
| Timing | Skip legacy root scheduler when wave result exists | Retain legacy calculation for reactions, dependencies and fallback cases not covered by the wave engine. |
| Material and fee math | Reuse calculations by equal job length in a single recipe/configuration | Preserve per-job ME rounding and fee rounding; preserve physical job count. |
| Catalog and reservations | Reuse immutable recipe indexes, full-chain traversal, and eligible shared allocations | Preserve saved vs edited plan distinction, stock priority and portfolio semantics. |
| Optional forecasts | Run build/buy reaction comparisons only when selected | Do not change user settings or persisted plan. |
| UI | No redesign, no new controls | Keep approved navigation and visual composition. |
 
## Evidence
Previous candidate 1ba7417: full TypeScript, engine, build, and 55 browser checks passed. Artificial 20 requests x 80 ms without admission spacing: serial 1626 ms, four lanes 401 ms. Authenticated browser fixture warm inventory 257–267 ms, zero new asset requests. These are controlled fixture measurements, not live ESI or user PC timings.
 
## Remaining scope
Do not remove legacy data readers, smoke fixtures, or alternative engine paths without dependency/parity evidence. Do not promise end-to-end live timings until measured on representative real accounts. Large catalog decode, unusual chains, encrypted cache quota/expiry, public installation-index cache, and work on main-thread tasks remain candidates for targeted profiling. Do not add Web Workers or split the bundle until measurement demonstrates a meaningful benefit.
