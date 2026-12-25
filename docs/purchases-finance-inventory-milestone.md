# Purchases, finance and guest inventory milestone

Development branch only. Four integrated blocks: manual purchase records and fees; configurable transaction methods and financial rates; manual station snapshots and observation history; Dashboard reference price editing and cash/economic summary.

Purchase records never add inventory. A received purchase is matched FIFO only to the physical quantity allocated to its plan at the chosen station. Historical cost and prorated fees replace reference value for that matched portion. Unmatched spend is visible and blocks complete profitability. Records remain draft changes until saved to the plan. Switching draft/plan is guarded if purchase records are unsaved; product change is blocked when recorded purchases exist.

Finance Settings retain reference default tax/broker rates (not verified character rates). Purchase order commissions estimated per missing material, not for direct or immediate purchases. Private contract fee only for private contracts. Freight and other estimated costs apply once per plan. Real fees are not verified against the client.

Manual inventory is an optional guest mode, not an ESI substitute: user confirms complete station list, parser resolves exact item names, latest quantity replaces the prior observation for that station, last 20 reviews retained. Different stations never compared. Stock differences do not establish purchases; PI/ice forecasts do not add stock. Dashboard review reflects station-level observations, not project-specific historical allocation changes.

Evidence: run 51700204469 (10 browser scenarios; PI and ice engines), 51701009992 (11, purchase reconciliation), 51701215105 (11, finance engine), 51701476056 (13, guest inventory and finance UI) all passed. Follow-up run 51701580786 verifies Dashboard price overrides and shared financial disclosure; compilation and engine tests passed, browser run pending at documentation time. No private ESI session, real account migration, client parity, or deployment yet.

Next: account/vault integration and selected character scopes; genuine station discovery and snapshots; project-specific review history and active-project financial views; end-to-end UX and parity. Keep main unchanged.
