# Queue checkpoint — visual consolidation batch

Development candidate 70df2adbc474564eca6ab80870503f1ac3924cbd, verified by [CI 51719660227](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51719660227). This batch does not replace the opt-in site currently on main. The original nine-phase queue remains in migration-audit.md.

## Completed work in the batch
- Shared visual direction: neutral Obsidian palette, tighter controls and consistent layout, no computed italic text on tested primary screens. This is a proposed design, not user approval.
- Design: three contextual requirements tabs, no duplicate blueprint in the production heading, numeric ME/TE inputs, direct blueprint choices, material groups with canonical per-group/all copy, collapsed component choices and pricing details. Product search only disambiguates variants where necessary. No industrial engine formulas changed.
- Dashboard: compact exact-copy profit display in M/B ISK, one material row per type ID with separate owned, paid purchase and pending purchase columns; fee lines retained.
- Settings: actual category panels instead of scrolling through every form at once. Hidden panels retain form state during category changes.
- Regression: all 23 browser scenarios passed, engine checks, typecheck and static package build passed. Earlier obsolete-selector failures and 395px document width at 390px viewport were corrected. Desktop/mobile screenshots and live image load statistics are included in the visual-review artifact. Fixture/demo values and mocked private ESI authorization are not real account verification.

## Queue state
01 audit: advanced, exact legacy parity still to be checked.
02 architecture: complete.
03 Settings/ESI: functionally advanced; live private authorization and full legacy session migration not proven.
04 engines: functionally advanced; exact EVE client parity, corporate jobs, complex blueprint/invention and full logistics remain.
05 visual system: implemented new direction, awaiting human visual acceptance.
06 Design: redesigned working page, awaiting visual acceptance and remaining parity.
07 PI/ice: working estimates and acquisition views; no actual colony throughput verification.
08 Plans/Dashboard: working priority, stock and financial presentation; real data parity still needed.
09 release: candidate built and tested; no visual publication approval. Next meaningful gate is consolidated visual review, then close remaining functional parity and final release verification.

No routine technical approval is required for reversible work. Do not treat this candidate as accepted UI solely because tests pass. Main remains on 0b675485231cc8954933632f909fbbf3057a446e for the /next/ app until the new visual direction is accepted.
