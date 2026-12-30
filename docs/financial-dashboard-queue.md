# Financial dashboard redesign — user-approved queue, 2026-12-30

Reference: user's Widow spreadsheet screenshot and Core Temperature Regulator example. Build on Characters/Settings patch c2df21d (focused run 52749135332 passed); Next remains bc47e78. Freeze this release scope; no production edits.

## A. Design and Results hero (implemented in first tranche; validation pending)
- Equal shared headline type/size on Design and Results; no italic text, Obsidian tokens, symmetry, responsive layout.
- Design: estimated economic profit and ROI; replace lower sale/pending metrics with cost buying all direct components, economic cost of selected mixed route, total installation. Compare using same recipe/runs/ME/TE, facility, pricing references and canonical ledger; no physical stock for direct purchase baseline. Keep owned material opportunity value in selected cost, recorded acquisition value where known. No assumed universal advantage for raw production. Unknown alternate-route fees or route-wide manual overrides must not become zero.
- Follow-up: explicit raw-material-only full-chain reference where supported, unit cost comparison, and savings delta; retain distinct scope and actual feasible schedule; do not invent unavailable upstream recipes, prices, or charges. Use existing graph and quote cache, avoid additional requests and expensive recalculation outside Design.
- Results: estimated economic profit = net sale proceeds - economic cost; cash profit = net proceeds - all paid and pending cash costs. Four metrics: economic project cost, net proceeds, cash project cost (remaining-to-invest context), installation already included. Label last recorded inventory estimates. PI forecasts separate until applied/confirmed by existing workflow, no fictional stock or double deduction.

## B. Product and sales disclosure (implemented; validation pending)
- Center product icon/name prominently, quantity 50 Units etc. Visible gross price/unit and gross price/lot; break-even inside default-collapsed Sale Settings, with comparison references, exact taxes/fees and markup. Preserve persisted manual sale price and choices. Adjusting references/markup refreshes all Results totals from canonical model. Design remains an estimate with same source. No plan label or visible disclosure chevron.

## C. Remove redundant price panel (implemented; validation pending)
- Remove Results Edit Prices duplicate material list. Keep material/blueprint prices in Design and Finance; relocate unique manual installation and additional blueprint expense editors to appropriate Design context; retain manual unit sale price in Sale Settings. Preserve edit/restore/copy, saved plan data and backups.

## D. Shipping (implemented; validation pending)
- One compact SIGMA Freight header; two balanced columns with selected cargo volume and shipping cost versus unshipped volume and selected Jita Sell collateral. Unknown vs not applied distinct. Remove cargo detail disclosure from Results; retain canonical selection controls in Design, manual freight alternative, exact volume/cost/rounding and collateral calculation. No loss of choice persistence.

## E. Final accounting ledger (implemented; validation pending)
- Purchase records remain optional, collapsed if practical; preserve reconciliation and actual costs.
- Final default-collapsed large Cost/Revenue Ledger with income, gross/net, sales tax, broker and contracts; materials owned/recorded/pending, blueprint and job charges (system index, facility, SCC, Alpha where applicable), freight and other expenses; totals economic and cash profit, paid and remaining. No double count. Preserve all detailed tables and unknown warnings. Header/title/empty header area toggles via accessible native disclosure, no arrow. Apply same disclosure style to sale/settings-related Result sections.
- ES/EN, desktop/tablet/mobile, full-width aligned tables with local overflow, keyboard/focus accessible, no duplicate controls.

## Gates
- Earlier Settings/Characters changes remain in candidate and must pass full release suite. Targeted-first: validate shared hero, cost comparison (direct vs selected mixed route, manual overrides, owned/zero/unknown inventory, purchase fees), ledger and responsive behavior, then final full suite and exact visual evidence once candidate stable. Existing tests for changed UX update only their explicitly superseded presentation assertions, preserve calculation/state/coverage. No Next publication before full gates and exact visual inspection.
- Remaining earlier queue: genuinely per-character refresh, market broker standings/venue automation, real ESI user acceptance. Do not silently claim completed.

## User refinement, 2026-12-30
- Results: four equal desktop horizontal KPIs ordered project cost, cash cost, net sale proceeds, installation red expense; mobile stacks as needed. Product icon to left of large title, centered group; Units, Unit Price, Lot Price in three equal columns, no meaningless decimal zeros and ISK suffix, copy exact values. Sale settings slim clickable title, no chevron. Shipping four columns: Volume, Shipping Cost, Collateral, Materials (number of selected material types; fourth metric chosen to replace removed unshipped volume, subject to user review).
- Market comparison is separate future scope, not part of this release: Amarr, Jita, HY-RWO, UALX plus exact locations confirmed by user later. Compare net executable/estimated sales, liquidity and fees, freight/collateral and economic/cash margins without treating inaccessible nullsec order data as known. Challenge premise, confirm three assumptions and goal before implementing.
- Earlier focused run 52751989855 passed for first financial tranche. New changes require targeted verification then full candidate release gates. No cross-provider reviewer available in this development environment: independent audit NOT PERFORMED. Preserve honest distinction.

- Diagnostic 52753185044 (04ae63a): 12 functional + 1 visual passed; visual edit harness lost its dynamic `.price` row during editing (active Robotics textbox confirmed in error-context). Fix locator to stable type ID only; no expected values, tolerances or coverage changed. Finance engine was not reached. Recheck these two before exact full release.

## Final user polish (2026-12-30)
- Results: only installation gets its own optional breakdown (actual system, facility, SCC, Alpha, additional fees where known, otherwise explicit manual/estimated total). Remove extra breakdown and remaining-investment label from project and pocket costs; preserve ledger. Sale Settings closed, title centered with percent/reset in same header, independent reset does not toggle. Expanded slider and comparison table only; no duplicate price fields, repeated title or explanatory footer. Break-even reference remains; edit manual sale price on visible Unit Price with shared editor. Shipping, registered purchases and ledger unchanged.
- Full CI 52754480911: engine/typecheck/build passed, 73/75 browser tests passed. Two stale selectors: formerly unique .big and active plans now in Settings > General > Plans. Preserve exact numeric and saved-plan assertions; open ledger before visible sales tax assertion. Focused checks before final release.

## Markets next module — updated composition, not part of current release
- Fourth primary tab Markets after Planetary. One compact surface equal thirds: left winner/profit/difference vs runner-up, center product icon/name and quantity, right identical Design search aligned on shared axis. No separate search strip. Responsive stacking. Initial selection follows Design; arbitrary catalog search and return-to-plan action do not mutate production draft. Shared exact copy and editable input behavior; computed results copy-only. Header blank areas toggle default-collapsed market detail; number copy, edit, reset and search never toggle disclosure. Keyboard-accessible disclosure without chevron. Winner green only among comparable known markets; unknowns, fees, volume and execution model handled. Exact stations/structures pending user confirmation. Build after current release.

- Full run 52756769887 (09b46a5): 74/75 browser tests, engine/typecheck/build passed. Sole failing locator matched SCC both inside the collapsed installation detail and ledger. Scope original assertion to ledger; additionally verify collapsed default and exact SCC equality when expanded. No runtime change. Re-run affected case before required release check.

## Post-release targeted correction: Design price reference switch
- User highlighted the Jita Buy/Sell column headers in Components and Moon Materials after publication. Restore compact clickable switch via existing shared PriceReferenceHeader, scoped to each table/tier; Settings remains global defaults and full overrides, no changes to manual edits or paid prices. No polling/market requests on toggle; demo stays read-only. Existing regression now verifies click, keyboard, independent scopes, shared profit recomputation and cache unchanged. Keep separate from Markets.
