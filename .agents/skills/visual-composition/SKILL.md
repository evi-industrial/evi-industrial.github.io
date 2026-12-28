---
name: visual-composition
description: Mandatory P0 visual composition, symmetry, consistency and easy navigation for EVE Industry Manager. Apply before designing, changing or reviewing any screen, component, preview, table or dashboard.
---

# Visual Composition & Navigation

**Priority P0 — highest UI/UX priority, shared with ease of navigation.**

The guiding principle is not to reduce the size of things, but to organize information better within the available space. Visual symmetry, concordance across the project, intelligent use of space and easy navigation are equally important. Correct calculations, accessibility and truthful data remain non-negotiable.

## Before designing

1. Identify the user's current question and next action. Show the answer first.
2. Reuse the approved Obsidian visual language and existing components before inventing new ones.
3. Group related information, choose shared alignment axes and size the layout to content. Use a 2:1 main/context layout when it serves a real purpose, not as an obligation.
4. Prefer a single cohesive composition over disconnected cards. Do not use a spreadsheet-style layout by default.

## Composition rules

- Keep each label close to its value. Center stacked pairs with 2–4px separation; inline pairs normally 8–16px, at most 24px unless justified. Never stretch a sparse label/value pair to opposite edges of a wide card.
- Arrange compatible independent metrics side by side when they fit. Use useful contextual information in remaining space, or narrow the composition. No filler, unnecessary vertical rows, decorative subtitles or meaningless empty columns.
- Balance density and breathing room: neither vacant nor crowded. Do not solve unused space by arbitrarily shrinking fonts, increasing padding or duplicating information.
- Align related headings, baselines, grid edges, dividers and controls. Symmetry means coherent visual relationships, not forcing identical widths on unrelated content.
- Reuse the same typography, color, surfaces, spacing, radius, hierarchy, states and control behavior for equivalent elements throughout Design, Plans, Dashboard, Settings, PI and Ice. Use #0d0d0d for all content backgrounds and table bodies; retain lighter category headers and controls. No italic anywhere, including placeholders. Copyable values never underline; hover exposes exact value. Align related actions to the right and group them when useful. Preserve the approved Obsidian identity, Barlow Semi Condensed display typography, no italics, and meaningful accent colors.
- Use real tables for comparable records; fit numeric columns to content and keep comparable values aligned. No huge blank gaps between columns; no clipping or awkward wrapping of short labels.
- Navigation must make the next action obvious. Use stable locations, concise labels, visible active states and progressive disclosure; avoid repeated controls, unnecessary dropdowns and nested navigation. Ensure keyboard navigation and accessible names.
- Use compact financial summaries with meaningful precision: 350M, 800M, 450M, 12.18M, 1.25B; no unnecessary trailing zeros. Exact table amounts use en-US grouping and two decimal places for ISK; integer quantities remain integers. Preserve exact copyable values and calculations. Never make unknown data look like zero.

## Reference composition: PI summary

User's Paint reference, December 25, 2026: one compact surface, three balanced columns, two vertically aligned label/value pairs in each column. Subtle vertical dividers. Planet usage progress directly beneath its value. No separate oversized row.

| Left | Center | Right |
| --- | --- | --- |
| Ahorro Produciendo PI — 350M ISK | Planetas Utilizados — 36 / 40 | Comprar Todo — 800M |
| Produciendo PI — 450M | Tiempo de Producción — 5D | Ahorro — 43.75% |

Illustrative data only. Savings is the leading value with appropriate positive color; use the approved display typography. The Design profitability hero retains its approved larger scale. All elements stay locally centered and closely grouped. Adapt responsively rather than copying the reference mechanically into every screen.

## Mandatory acceptance gate

Before declaring any visual change complete:
- [ ] User can identify the main result, current location and next action without searching.
- [ ] Related labels and values are close; independent metrics share rows when space permits.
- [ ] Shared alignment axes, spacing and component styles are consistent with the approved baseline.
- [ ] No avoidable dead space, duplicated content, unnecessary controls or excessive density.
- [ ] Tables show full meaningful data with readable, content-appropriate column widths.
- [ ] Equivalent controls behave consistently; keyboard navigation and focus work.
- [ ] Inspect actual rendered screenshots at 1440px, 1024px and 390px; verify no clipping, overlap or document overflow. Measure label/value gaps and alignment where relevant.
- [ ] Exact numeric values and existing functionality are preserved; no italic text in visible UI.
- [ ] Distinguish automated geometry checks from human aesthetic acceptance. Never claim a visual pass without inspecting the rendered result.

If any check fails, revise the composition before advancing. Do not require routine user approvals for reversible adjustments. Publication remains a separate approval.

For PI, only the result and context header uses 2:1; the explanatory plan and its tables span both columns. Use meaningful charts derived from plan data and group actions to the right. The product header and editable controls have a shared horizontal divider. Use the user's selected accent for item hover and active states, without decorating numeric hover.

## Semantic type and spacing contract
Use shared support text 14px/500/1.35 desktop and 13px/500/1.35 mobile for labels, clocks, explanations, metadata and financial captions. Section titles 20/18px; card titles 16/15px. Do not invent per-screen sizes or use italic. Actual financial values may use distinct approved display hierarchy. Measure computed styles across pages. Keep editorial title at top, tight rhythm, small meaningful chart and content-width mini tables, no decorative legend dots or redundant diagnostics in the flow. Apply changes to shared components rather than screen-specific copies.

Blueprints use the same material-category table primitives, title and copy actions. Only Planos and Fórmulas groups. One original per required distinct type, manual/Jita Buy price, remove X, restore list above/right. No separate type/acquisition control strip. Additional copy cost belongs in Dashboard.

Prices: double-click edit, blur/Enter commits, Escape cancels; no Save button. Stable action column for restore icon, no reflow after editing. Equivalent material and summary headers share height and title baseline. Language switch stays in the header; translate PI and blueprint labels with locale. Ice is conditional on actual requirements. Do not remove physical manufacturing requirements to hide purchase costs.

The PI six-metric card uses only its single horizontal divider. Planets Used displays the numeric used/available count without a progress bar or extra line. Material completion progress is unaffected.

Shared table actions use 26px icon slots (copy, reset, X) without button chrome. Keep header alignment and left-align quantity/status headers and values. Row reset visible only for manual price; X revealed on hover/focus or touch. Never move columns on hover. Status has colored text only.

Match PI header to Costs exactly; actions below. Material reset beside category copy, reserved invisible slot until changes. Whole row hover using accent, PI purchase X/reset same shared icons. Ice efficiency compact sidebar card. Global export icon group separated vertically; common 19px glyphs. Copy feedback adjacent to the actual pointer click (keyboard anchor fallback), not the screen corner.

Ice reprocessing: independent sibling card below Ice Summary with shared 48px header. Yield inputs share 0.1–90.6% range, one decimal and bounded arrow steps.

Character settings: use shared spacing and right-aligned actions, clear divider padding, no clipped navigation labels or numeric-only station options. Keep technical implementation labels out of the user interface.

PI purchases follow the approved Blueprints table: gray category strip only, black column header/body, identical header height. PI optimize/refresh and strategy/copy share one compact row, wrapping only if needed.

Ice Summary uses the same gray category header and black column headings/body as Blueprints; an internal gray Forecast Yield strip separates both tables. Missing materials left; recommendations and forecast right; independent Reprocessing below. No duplicate block metric or text copy button.

Data-quality notices: one unobtrusive header information icon and disclosure with clear actions, no loose banners between navigation and content or paragraphs inside the profit hero. Keep blocking errors visible, but avoid duplicate nonblocking warnings or any movement of the main financial hierarchy.

Character detail cards: compact label: value rows for location and balance; restrained green for a known balance; ship and implants share a row on supported widths. Industry displays only inventory authorization, blueprint count, and undelivered jobs. PI chips are actionable and retain visual density. Avoid duplicate inventory controls; source switching belongs in Inventory settings.

## Consolidated interaction and spacing review
Dynamic requirement navigation shows only relevant activity tabs (Materials and Blueprints always; PI, Ice, Reactions, Invention based on complete chain). Activity tables share label/quantity/price axes, category header height, copy icons and right-aligned action group. Keep alternative forecasts separate from current costs; no repeated warning paragraphs. New Plan beside search clears only the draft; Refresh Data is a distinct header action. Shipping is its own centered checkbox column. Production heading shows estimated elapsed time with compact slot counts, not summed job-hours. Character cards use adjacent label/value, green wallet, ship and implants same row, one inventory toggle, planet deep link. On narrow screens wrap controls and keep overflow local. Verify actual screenshots at 1440/1024/390 before visual acceptance.

Do not use a sticky profitability hero: it obscures the industrial tables when scrolling. Keep its visual hierarchy at the top in normal document flow. Blueprints & Formulas shows the advanced/basic formula groups prominently in the same pane, not only the separate Reactions tab. Align runs and state columns across optional tables; avoid duplicate active rows.

### Requirement navigation invariant (2026-12-26)
Never redesign a working navigation layout merely because a conditional activity becomes available. Materials, Blueprints & Formulas, PI, Ice, Reactions and Invention share one horizontal row at desktop widths (1024/1440), equal-width/equal-height buttons, same established selected styling; two copy icons remain grouped on the right, separated by a vertical rule. Only at <=680px may the nav wrap. Reject desktop multi-row grids, even if there are no overflow errors. Test all visible button tops, heights, widths and action-group alignment on Auto-Integrity; capture the nav itself. Preserve unrelated layout and behavior.

Approved redesign: Materials is the master table and summary style. No independent Full Chain, Build Components or Material Shipping panel; keep actual purchase list and per-material shipping checkbox. One Formulas table with Advanced column header, Basic gray internal separator, same reset/copy/hover X and Missing/Status/Jita Buy axes as Blueprints. Reactions uses one plan table and contextual ingredient expansion, one optimizer summary with single dividers. No gross/from-scratch or current-plan-shortage banners. Profitability hero one large number; four equal secondary KPIs, muted blue sale proceeds, no duplicate subtitles. Align Product/Runs/ME/TE labels and controls; notifications contain diagnostic information. Keep all numerical values copyable.

Visual regression review: group strips use the existing --section-header gray, not --result-surface black. Reaction optimizer buttons share one balanced row and exactly one divider between adjacent sections. On phones the global header must not overlay scrolled tables. Optional fuel manufacturing blueprints are not shown unless that manufacturing activity is part of the plan. A root job's conditional parallel forecast is not a whole-chain duration.

Approved update: Advanced and Basic repeat identical dark column headers, including Missing/Status/Jita Buy (formulas) or Runs/Produce/Status (reactions). Both tiers have independent copy and restore in the rightmost header cell. No contrasting gray separator. Capture a basic and advanced reaction expanded simultaneously; preserve the existing main layout and hover controls.

Notification control: always-visible neutral outline bell matching adjacent header icons. Only a small red unread-count badge is colored; no red icon or yellow dot. Remove badge on reading and leave persistent unresolved details accessible; remove resolved conditions automatically. No header reflow or new diagnostic banners.

Table density: give the item name the remaining width; use compact, stable numeric/status/price axes, preserve the hover action column, wrap only when needed at word boundaries. No global horizontal scrolling. Reaction dropdown uses fixed matching ingredient columns, local overflow and no background hover/focus fill (text hover is retained); parent reaction rows keep their normal hover. Live unit price headings use one clickable Jita Buy/Jita Sell control with a neutral icon, not a second row or expanded menu.

### Next queue — divider audit (2026-12-26)
Audit all requirement navigation, Materials, Blueprints & Formulas, their summary and sidebar panels, and equivalent PI/Ice/Reactions/Invention components. Adjacent blocks must have one intentional visible divider, never doubled borders, stacked rules, or redundant separation from nested wrappers. Preserve meaningful table grid boundaries and outer card edges; remove the redundant rule at its source rather than layering arbitrary overrides. Inspect screenshots at 1440/1024/390 and assert shared boundaries have one line, with no spacing, alignment or navigation regression. Notification panel uses a compact title and right-aligned text Clear/Limpiar action, one brief sentence per entry, outside-click/Escape dismissal and a scrollable list without changing the header geometry.

Project expense ledger uses real concept, material/blueprint and ISK columns. Group buy-order broker fees under one shared row-group label; align all icons/names and amount axes, use the wider right panel where appropriate, no repeated fee prefix/dot. Generic expenses span the two descriptive columns. Preserve every ledger line and exact copyable amount; grouping is visual only, never a change to accounting. Check desktop and narrow widths with local overflow only.

Dashboard is financial-first: Rentabilidad/Profitability is the first main content block, regardless of active project count. Move active-project management, priority, pause, history and portfolio summary to Plans, without duplicating active cards in saved inactive plans. Place selected product and output units together in a compact context line immediately after the hero; no standalone oversized product card or redundant evaluation paragraph. Keep detailed financial and inventory review accessible. Verify start project opens profitability, Plans preserves all management actions, and no page overflow.

Settings navigation: request the complete necessary read scope set at the first explicit sign-in, with a single reauthorization action. No basic/industry/details permission menus. Keep a compact Planetary Monitor shortcut, no separate details refresh; the global refresh also refreshes character details. Stations groups manufacturing, reaction and refining settings. The FAQ is bilingual, plain language, large readable questions, direct navigation and honest examples. Spanish labels use Panel, Estaciones, Planetaria y Hielo; retain canonical EVE item/market terminology. No double borders in summaries; a cost block owns its top divider, not both edges.

Settings navigation stays in one compact row; use local horizontal scrolling on mobile, not stacked oversized tiles. Profitability has a small refresh action at the right, keeping centered heading and metrics. Stations removes duplicate explanatory paragraphs and 1% shortcut, uses solar system names (not visible IDs), and aligns remove/refresh in one row. Keep real errors and unknown status accessible.

Compact settings navigation acceptance: 34–40px button height, same top axis, complete single borders, no page-wide overflow and local scrolling on phones. Replace the older 40px minimum gate with this explicit user-approved size range.

Planet allocation UX: one compact table with Character, Colonies (observed/max) and To Use columns, no repeated explanatory sentence per row. Use count is intuitive: 0 excludes and max uses all; a single column heading names the control. Keep values aligned and compact on narrow screens.

Planetary operations supersedes the prior donut/legend and duplicate production tables: one What to Produce table (material, planets, total yield) and one adjacent What to Buy table (material, consolidated quantity, unit reference, copy), roughly 40/60 desktop, stacked only on narrow screens. Inventory inputs appear only if used. Character Plan comes last, with explicit extraction/production role. No speculative sales valuations or ingredient-by-product dropdown in this workflow. Preserve complete copyable purchases, actual costs and local overflow only.

Design/navigation symmetry (2026-12-26): the product search owns exactly half of the desktop input row; Runs/ME/TE share the other half (2:1:1), identical input heights and baselines. No inline New Plan text button. The product input row and requirement navigation use aligned right action rails with matching two icon slots; New Plan and Recalculate All are immediately after TE on the product row, never on the main navigation. Divide the space remaining after the fixed icon rail equally between Product and Runs/ME/TE. The lower rail contains copy purchases and report. Use native hover titles, accessible labels, no duplicate profitability refresh. One shared 6px gap token for adjacent independent navigation/action controls across screens, with accessible control sizes unchanged; only wrap when narrow screens require it. Do not apply this token indiscriminately to table rows, section spacing or nested content. The previous 2px control gap made independent bordered controls appear fused; 6px preserves visual separation without unnecessarily increasing vertical density. Both paired icon rails inherit the shared token. Test actual rail edges, field widths/baselines and computed gap at desktop and overflow on mobile.

Production planner (approved 2026-12-27): dedicated Settings > Production Plan category immediately after Stations, not main navigation or nested within Stations/Characters. Place tools by user intent rather than technical dependencies; wave-specific notifications open Planner, station configuration stays in Stations. Center product and three totals; four aligned controls, shared numeric formatting and 6px gaps; 8px progress; each wave header one row with output, duration, plus and X on a shared right axis. Character rows use the same TableAction X, rightmost column, hover/focus only. No redundant subtitles, extra apply/cancel panel or status narration. Single click toggles/fills, double click/F2 edits in place, Enter/blur commits, Escape cancels. Local horizontal overflow only on narrow screens; paginate large wave sets.

Settings navigation refinement: six primary categories (Characters, Inventory, Stations, Production Plan, Planetary & Ice, General); Finance shares Inventory with Stock as a secondary pair, and Appearance/Backup share General. Center secondary pair, use the shared 6px gap and indicate parent active state for either child. Direct setup/FAQ/notification links still select the exact subsection. Keep main navigation unchanged.

Planetary is a primary workspace alongside Design and Dashboard; Settings and FAQ are header actions. Capacity and Planetary Monitor use two equal secondary tabs. Design retains its optimizer, Dashboard retains the existing forecast, and the character card retains its non-PI functions. Settings hosts Ice separately. No redundant outer Planetary Industry title or standalone Monitor button.

Planetary planner refinement: compact character input, deadline (h), customs and hauling (ISK), slot controls and Add Character on a single desktop row; options commit on blur. Use one capacity table: Character (portrait, name and ESI/Manual inline), To Use (manual max remains editable inline), six or fewer skill-limited rectangular slots, rightmost X. No duplicate colony/max columns, circular planet backgrounds or decorative gradients. Vector icons depict recognizable planet types; observed cards show material and recorded extractor time, explicitly stale/unknown if unavailable. Applied optimizer assignments replace only the displayed slots, show Plan applied and Reset, and never mutate observed colonies or inventory. Browser checks: short labels, no clipping, reset restores observed view and removes applied forecast, mobile local overflow only.

## Horizontal-first and shared control geometry (2026-12-27)

Use available desktop width before consuming vertical space. Compose by task and actual content widths, not a fixed two-column template. Keep related controls in one horizontal row wherever readable; reuse the existing 6px control gap and existing design tokens. Do not reduce the workspace width to accommodate a component. Wrap only when the available width requires it; never create page-wide overflow.

Use one shared control-height token for standard inputs, selects, checkbox pills and action buttons, including actions in a card header. Equal height means equal measured border-box height, not similar padding. Use the same control font size and line-height; action emphasis may change weight, not scale. Vertically center text, icons, checkboxes, chevrons and unit suffixes. Center short dropdown and numeric values; long entity names may be left-aligned to preserve readability. Keep reserved arrow/unit rails clear of text and native number spinners.

Canonical editable percentage convention across the application: one visible percent sign inside the field at the right edge, vertically centered, with identical inset and control text scale. The numeric value contains no percent character; never duplicate the unit in the visible label. Accessible labels may include the unit. Reuse one shared percent-field presentation, preserving exact numeric/ppm semantics, precision, editing and copy behavior. Non-editable metrics display value followed by %. Audit existing call sites before replacing the controls; do not change accounting or conversion logic.

Station profile target: Station / Structure / Rigs in row one; Space / Account / Station Tax in row two. Assume Rigs checkbox pill and Apply Station share the right action rail of the station card header, vertically aligned to the title and matching field height. Keep confirmed rig groups and overrides available in Advanced. Reprocessing uses the same header/field language; Station and Tax adjacent. The next approved Ice migration will retain a single editable yield control in Design > Ice > Settings, with Enriched Ice and Allow Krystallos alongside it in equal-height controls of the same text scale; remove duplicated editors only after preserving settings, routes and tests. These are layout acceptance targets, not a statement that migration is already deployed.

Binary gates at 1440 and 1024: (1) shared standard field/action border-box heights differ by no more than 1px; (2) station card title and its action centers share the same y-axis within 1px; (3) three ice controls have identical outer height, baseline and computed font size; (4) every visible editable percentage uses the same suffix placement/inset/size and no duplicated label unit; (5) six industrial fields occupy two horizontal rows of three on desktop; (6) controls and text never overlap or clip. At 390px preserve accessible targets and local scrolling, without page overflow. Inspect rendered screenshots and measure bounding boxes, rather than declaring success from CSS alone.


## First-run and header composition
A genuinely blank, unconfigured draft presents a short bilingual welcome with two clear paths: connect an EVE character via existing SSO or enter settings manually. Keep product search functional and allow starting a plan without authentication; no compulsory onboarding or invented defaults. Connected/confirmed manual workspaces use the compact new-plan row. Never reset existing plans, account sessions, settings or inventory for onboarding. Replace the guest label with an actionable localized sign-in label; show the connected portrait/name independently of inventory mode. Header uses a compact industrial vector brand mark (no decorative vertical line), existing display font and accent, aligned clock/profile/utility controls and text-only ES/EN after the bell. Selected language is accent text, not a filled pill. Header clock, profile and language font sizes share the support token; utility icons are proportionate and centered. Verify blank, connected and manual routes, language switch, 1440/1024/390 overflow and no duplicate product picker.

## Planet art and interaction feedback
Use one shared planet-type icon with CCP Image Server type IDs (not individual planet IDs); local vector fallback on image failure, no decorative backgrounds. Monitor: six aligned horizontal slots per character on desktop, 58px planet art, one primary name; only add type when different from an observed name. Material icon is separate from planet art. Local scrolling on small screens. Every actionable control has an immediate pressed state, hover and keyboard focus; async refresh shows busy feedback only while actual work runs. No layout jumps, slow page transitions or invented success. Respect prefers-reduced-motion. Test computed pressed style, state changes and overflow.

## Colony detail: operational hierarchy
One compact header (planet art/name, Back to origin, Refresh); identity and level in a single secondary line; consultation timestamp and freshness caveat available via ESI disclosure. A stale or missing observation remains visibly flagged. CPU and powergrid show facility/head subtotals excluding links; third KPI groups remaining projected extraction by raw material, or nominal hourly factory capacity when no extractor exists. Never sum unlike materials or equate nominal capacity/forecast with inventory. Facility output quantities stay next to their material names; input → output, cycle, theoretical remaining only within a fresh recorded cycle, last recorded start, and unconfirmed activity. Storage/launchpad/command center: capacity/free/occupancy on left, recorded inventory on right; one or two items use compact rows, larger inventories use a table. Empty storage states remain explicit; empty extractor inventory may be omitted. Keep existing extractor curve and full metrics, remove redundant headers and move technical explanation into the estimate label. No network or financial changes. Desktop uses horizontal space; mobile wraps without page overflow. Tests preserve unknowns, expired programs, budget, capacity, forecast curve and navigation.

All primary pages share one desktop content width; do not widen only Planetary. Secondary navigation inherits Materials / Blueprints tab styling; no accent underline or accent outline. Planetary navigation uses a tilted ringed planet mark. Colony overview combines resource budgets, estimated remaining extraction grouped by raw product, nominal factory output by finished product and next observed extraction-cycle boundary; no unlike-unit totals or inferred actual production. Installations default collapsed; the summary row gives relevant material and quantity/state, with native keyboard-accessible expansion and an expand-all control. Two-thirds operation / one-third inventory for factories, equal halves storage. Reaction formula name is the disclosure target, no separate arrow. Preserve station profiles and all existing character functions.


## Navigation hierarchy (approved)
Primary Design / Planetary / Results uses existing filled accent selection and neutral gray hover with full accent outline. Secondary tabs use the Materials and Blueprints shared state rules: dark gray neutral idle, gray/white hover, near-black selected surface, subtle neutral full border and accent-tinted text; no colored underline, no colored outline. Use theme accent, not hardcoded red. Match actual computed styles between Design requirements and Planetary tabs. All primary views share the same main width (1160px maximum) and horizontal padding. Results / Resultados is the visible label; keep internal dashboard route and data intact. Header utility icons share 18px line geometry and consistent stroke. Verify widths and tab states at desktop and mobile, preserve keyboard focus and notification behavior.


Settings consolidation: General contains Appearance (including existing refresh policy and Plans entry), Characters and Backup. Inventory contains Stock and Finance. Stations and Production Plan remain independent. Character cards, their controls, account permissions, refresh semantics and direct links remain unchanged. Header avatar, welcome, ESI callback and FAQ character links open General > Characters directly; top-level General opens Appearance. Verify active parent/child, all existing navigation and permission flows. Do not create duplicate settings or additional background requests.


## No inline explanatory copy in compact operational panels
PI metric and cost cards must start at the same horizontal baseline. No permanent explanatory paragraphs, instructional subtitles, forecast disclaimers, or warnings inserted above/below KPI grids or between cards. Put essential blockers in the notification bell with a direct route to the affected PI tab; concise contextual titles on relevant buttons or headings explain assumptions without adding rows. Keep actual unknown values, disabled actions and freshness safeguards; never conceal a calculation failure by inventing a value or enabling an invalid plan. Normal empty states need no paragraph when the metrics already express them. Apply in both languages and at all widths; verify geometry and absence of stray paragraphs in browser tests.


PI operational layout: What to Produce occupies the left column; What to Buy and Use from Inventory share an independently stacked right column, with one standard 12px gap. Inventory starts immediately below purchases, even when production is taller. Character Plan spans the full width below both columns. On narrow screens use one column in semantic order; if no production card exists, the purchase stack uses the full width. Never insert a full-width inventory row merely because the production table is taller.


Settings secondary navigation must accommodate its actual child count: General has three equal buttons in one row, Inventory has two. Full shared content width, no orphaned row, same neutral selected border and accent text as Materials; mobile may wrap label text but not create an orphan button. Results product context is the compact header inside the sale-price card, not an independent floating row; align its left/right edges with the card metrics, keep the product icon, quantity and plan action intact. Verify desktop and mobile geometry and computed selection colors. Do not modify financial calculations for a composition-only correction.

### Station and pricing scope regression (2026-12-28)
Manufacturing, Reaction and Reprocessing share FacilityCard and identical station input styling. One search icon in the same navigation row, right of three equal activity buttons. Search query, explicit search results and manual disclosure belong only to the selected activity. Common authorized station metadata is not an implicit selection. Check desktop/mobile geometry, all three activity switches, independent manual actions and saved station/tax values. Never wire requirement table headers to global Settings: each table or formula tier has a plan-scoped reference, and alternative route forecasts do not modify actual direct costs. Missing quote placeholder is marked 0.00*; never pass unknown as verified zero.

### Invention composition
Keep recipe and summary card top edges and header heights aligned. Source blueprint and plan context occupy a compact shared row; exactly four numerical inputs in an equal two-by-two grid, equal widths/heights and aligned column/row axes. Three output metrics use equal columns. No stale-price paragraph above one card; stale status remains visible inside summary, and calculation notes are available by disclosure. Test desktop/mobile in both languages; preserve assumptions, formulas, unknown costs, alternative vs actual plan accounting and copy actions. Composition-only correction must not change calculation logic.
