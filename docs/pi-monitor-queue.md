# Queued: Planetary Industry monitoring workspace

Status: **Initial read-only matrix and pin detail implemented.** User reference: Rift Intel, two screenshots supplied December 25, 2026 (planet matrix and expanded planet detail). This is a read-only information and planning experience, not remote control of EVE colonies. Complete the current pricing/inventory/industrial-engine review first. UI placement (separate PI page, Characters, or another PI workspace) is deliberately undecided.

## Reference A — Colony matrix

The source screenshot displays one row per character, portrait on the left, up to six circular planet slots, a planet/product icon overlay, remaining time badges, and empty slots represented by a plus. A summary at the top reports total planets and idle colonies. Improve on this with portrait AND character name, clear counts (used/available/attention), meaningful labels, compact spacing and keyboard-accessible planet targets. Show actual planet type, product(s) or multiple-product state, extraction expiry and confirmed attention states. Empty slots reflect validated capacity, not an assumed six for every character. A red attention marker must mean a verified issue, not merely missing data.

## Reference B — Colony detail

Clicking a planet opens a dedicated detail view with a Return/Back action preserving previous matrix context and scroll. The screenshot shows Calventus, a planet in Q-U96U I, two jumps away, and an extraction program expiring in 21h 15m. It illustrates a level 5 command center, CPU and power bars, launchpad, storage facility, a ten-head extractor producing Heavy Metals and several basic factories producing Toxic Metals. These are reference examples only, never fixture values to present as live data.

Requested information:
- Colony header: character identity, planet name/type, solar system/security where available, distance in jumps from a clearly identified known origin, remaining extraction program time.
- Command Center: facility name/identifier, level, CPU and power used/total/free, storage where applicable.
- Launchpad and Storage Facility: capacity, occupied/free m³, inventory by item and quantity; filling rate or time-to-full only when a defensible estimate is possible.
- Extractor Control Unit: resource, installed heads, installation/expiry times, cycle duration and progress, time remaining, output per cycle/average per hour/total and extraction chart only where source data or a validated calculation supports it.
- Basic, advanced and high-tech factories: distinguish actual facility type, display name or stable label, input/output product icons and quantities, cycle progress, producing/waiting/unknown status. Use a circular cycle indicator where justified.
- Visual semantics: restrained cyan for extraction, amber for factories, neutral blue for storage and red for verified attention. A white progress arc can show the elapsed cycle fraction; no decorative warning markers. Follow Obsidian shared typography, table/header styles, compact layout, dark surfaces and configurable accent. Bilingual ES/EN interface; retain canonical EVE item names.

## Research and feasibility gates

Verify current official EVE APIs and scopes before selecting a design or making promises. Investigate colony list and colony layout data (pins, links, routes, inventory contents, extractor configuration, program timestamps, factory schematics), skill capacity, static item volumes, facility CPU/power costs and planetary link requirements. Assess location and universe routing for jumps. Check whether per-pin display names, cycle state, exact extractor curve, output per cycle and filling rates are available or must be inferred. Do not infer a factory is idle simply because a snapshot is old. Distinguish reported, derived/estimated and unavailable fields; show observation age and explicit refresh. Respect authorization per character, cache expiry, rate limits and partial failures. Do not promise background updates while the browser is closed, resetting extractors, transferring resources or modifying colonies through this monitor.

## Acceptance before implementation is considered complete

- Matrix handles several characters, different skill capacities, occupied and empty slots, expired programs, multiple products, unknown or stale data and failed permissions independently.
- Planet detail handles multiple extractors, factories, launchpads, storage pins and missing fields, with accurate units and time semantics. Return preserves context.
- Verify observed quantities separately from simulated production; never label estimates as live confirmed balances. Read-only monitoring does not alter inventory, project reserves, manual profiles or profitability.
- Use mocked positive/negative/stale scenarios then user-authorized live account checks. Preview only at /next/ until explicit production approval.

Reference preservation: the screenshots are summarized above in durable text for future chat migration. Original screenshots were supplied in conversation; no image binaries are copied into the repository in this documentation-only change.

Initial implementation: three concurrent character/planet reads, observed colony names, skill-capacity slots, recorded program expiry and contents; explicit unknown and expired-cache states. Planet colors are visual type indicators, not photographs. Pending: actual schematic inputs/outputs, static facility CPU/power and volume, system/jump details, validated extraction curve and factory estimates. The colony endpoint may not recalculate until the player visits the colony in EVE; do not claim real-time status. Schema reference: https://docs.rs/eve-esi-client/latest/eve_esi_client/types/struct.CharactersCharacterIdPlanetsPlanetIdGetPinsItem.html .

Follow-up: pinned PI schematic mapping for factory products and inputs, recorded contents volume when all type volumes are available, named systems, and public metadata caching. Facility CPU/power, verified capacity, exact extraction curves, jump count and inferred factory operating state are still not implemented.

Follow-up development candidate: summary reports verified occupied/skill-capacity slots, actual expired extractor programs (not stale observations), distinct permission/unavailable/pending states, named observed products, program elapsed time only from recorded timestamps, and return-to-matrix focus/scroll. Tests added for partial and stale data. Exact production cycles, facility capacities/CPU/power, live factory states and real-account verification remain open. No production changes.

Next development block: carry verified capacity from the pinned CCP type table (separate from item/packaged volume); include high-tech plants. Detail shows recorded used/free storage and occupancy only when known, plus Command Center budget and pin/head CPU/power subtotal excluding links, explicitly not total consumption/free CPU. Factory-only colonies are distinguished from unknown extractor status when all facilities are recognized. Cache hits retain the original observation timestamp and absolute expiration. Static CPU/head/level reference: https://wiki.eveuniversity.org/Planetary_Buildings ; type checks https://everef.net/types/2544, https://everef.net/types/2541, https://everef.net/types/2133, https://everef.net/types/2482 . No extra API endpoint or frequency introduced. Exact links, jumps and extraction curves remain pending.

2026-12-25 extraction follow-up: local, bounded program projection using the CCP developer documentation curve (https://developers.eveonline.com/docs/guides/pi/), with reference decay/noise constants 0.012/0.8 and integer truncation, valid ESI seconds and complete install/expiry times. Estimated total, hourly average, current cycle, remaining output and elapsed cycle chart; clearly a forecast, not measured extraction or inventory. Expired observation hides the forecast. No additional endpoint calls. Actual live output and factory activity remain unconfirmed. Nominal factory capacity uses the schematic cycle duration. Resource/storage metric grids share fixed column axes. Pending exact planetary links, route distance, verified per-type dogma constants and real-account comparison.

Character feedback follow-up: direct planet-chip navigation opens the exact colony and returns to the originating card. Direct mode requests only that colony. User finds full PI detail visually overwhelming; larger information-architecture redesign remains pending their review; avoid adding more always-visible diagnostics before establishing a summary-first hierarchy.
