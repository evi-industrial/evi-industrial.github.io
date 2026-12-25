# Character inputs and active project reviews

Development only. No modification to the production index.

- OAuth browser regression at [51703990919](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51703990919) passed all 16 cases, including mock callback, encrypted IndexedDB persistence, reload and station selection. All network on the simulated official origin was intercepted. This does not prove real EVE authorization. The old session vault is untouched; existing accounts must be reauthorized or migrated in a separately verified process.
- Effective profiles use the selected pilot's active skills and selected production station's resolved system ID. Inventory station remains a separate selection. Manual applied profiles take precedence. Unverified bonus values remain a base estimate, and installation fees require confirmed rates. Skill reference IDs: https://everef.net/types/3380, https://everef.net/types/3388, https://everef.net/types/45746, https://everef.net/types/2495.
- PI capacity uses Interplanetary Consolidation and explicit commitments; capacity is not evidence of Omega eligibility or unused colonies. Duplicate manual names matching connected characters are excluded. Actual colony data and per-planet capacity remain unverified.
- Active projects allocate stock in saved priority order. Raise/lower priority, pause and activate are reversible; no inventory is mutated. Local history keeps up to 20 confirmed allocation observations per project. Comparable changes require the same station/scope, requirements and configuration. These changes are not purchase evidence. No background synchronization while the browser is closed.
- Follow-up CI [51704936515](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51704936515) passed typecheck and engine checks; browser fixture failed because a text selector matched several newly displayed character labels. The selector was narrowed and additional skill and project lifecycle scenarios added in [51705155072](https://github.com/evi-industrial/evi-industrial.github.io/actions/runs/51705155072). Check the final run result before claiming all regressions pass.

Next: physical blueprint inventory and PI colonies, account/profile polish, consistent settings navigation, full plan migration review, and visual/client parity. No deployment without final review.


## Queued — Character overview cards (user reference: Rift Intel, 2026-12-25)

Status: **first card and read-only overview implementation**. Public affiliation, optional location/ship/wallet/active implants and observed colony counts are implemented; private structure metadata, scope registration and live account verification remain pending. Planet layout details remain in the PI monitor queue. The user wants an at-a-glance industrial account overview, inspired by Rift Intel's compact portrait/list composition, not a copy of its interface.

### Card contents
- Character portrait and name; corporation and alliance logos, with accessible names.
- Current solar system, location (docked or in space, when observable), named station/structure and structure type/icon where verified.
- Current ship name and icon, including capsule; no invented docking status.
- ISK wallet balance per character.
- Active clone and its installed implant icons; do not confuse jump-clone implants with active implants.
- PI capacity/used planet counts, actual colony names/types and relevant planet icons. Show extractor status and remaining time when available. A red indicator means a verified condition requiring attention, e.g. an expired extractor program; unknown data or missing permissions must not be presented as an inactive extractor.
- Keep the portrait, affiliations and identity together; use compact aligned metadata and icons; avoid decorative dots/warnings seen in reference. Responsive layout with no oversized empty space, shared visual tokens and keyboard-accessible actions.
- Retain inventory inclusion and disconnect controls, but visually separate account management from character information. Avoid exposing raw location identifiers or technical API jargon.

### Functional acceptance
- Verify current official endpoint/scopes for wallet, corporation/alliance identity, location, ship, active implants/clone and colony details before implementation. Request optional permissions explicitly; no forced blanket authorization.
- Distinguish actual colonies from skill-derived capacity; preserve manual committed-planet configuration. Do not imply an exact extractor status without successful observation. Display understandable pending/unavailable/stale states and refresh timestamps as appropriate.
- Respect cache expiry and rate limits, handle access failures per character, and avoid blocking the entire card list. No claim of continuous monitoring while the page is closed. A user should be able to open the page, refresh and see which colonies need attention without logging into the game.
- Verify with mocked positive, permission-denied, stale, mixed-account and expired-extractor states, then user-authorized real-account checks. Use the approved dark UI, selected accent, and semantic red only for real attention states.
- Review in /next/ before any promotion to the original application. No implementation or deployment in this documentation-only queue entry.


## Queued — PI colony matrix and detail monitor

See [PI monitoring workspace and screenshot reference notes](pi-monitor-queue.md). Research-only, no implementation yet. Preserve the current manual PI planner and complete existing engine/inventory work first.

API references: https://developers.eveonline.com/docs/services/esi/overview/ and https://docs.esi.evetech.net/docs/XML_to_ESI.html . New optional scopes must be enabled for the registered EVE application before real authorization will work. The preview does not change the developer registration.
