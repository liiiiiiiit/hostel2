# TASK 25 — Baseline UI/UX audit

Baseline: GitHub default branch `codex/qa-task-24-final-acceptance-20261202`, commit `c6a1bf7f23438166a96d0d8895dcafeb3173bab6`, tree `33365efe6697b5d76511fb4753a4417185fcf29a`. Reviewed on 2026-12-03. Original scope and QA evidence: [TASK 21](../qa/task-21/), [TASK 22](../qa/task-22/), [TASK 24](../qa/task-24/).

## Observed implementation problems

| Area | Existing design | Impact / response |
|---|---|---|
| `AdminPanelView.tsx`, `DashboardLayout.tsx` | One shared dashboard shell with a large Content & requests group, generic icon repetition, flat scrollable menu | Poor discoverability of 37 entries; group by business domain, dedicated shell, search, collapse, drawer |
| `CentralAdminOverview.tsx` | Single long count list, then activity/financial side panel | Scan cost and unused space; real action tiles and grouped counts, queue information, refresh |
| `CentralAdminRecords.tsx` | Large article cards for a minimal fixed record projection; fixed 20-row pagination | Dense desktop records hard to compare; responsive semantic table, optional columns, page size and filter reset |
| `ModerationCenter.tsx` | Existing selection, state transitions, preview/history but muted plain statuses | Explicit semantic badges; consistent filter surface and request cancellation |
| Specialized editors (`AccountAccessManager`, `RentalOwnersAdmin`, `ServiceProvidersAdmin`, `ServicesAdmin`, property, booking, job, tour, article, review, finance, support, settings, audit, demo) | Existing business forms and independent actions; inconsistent spacing and dark surfaces | Shared scoped controls and layout; do not replace dedicated editors or duplicate APIs |
| Mobile | Shared inline expanding list can consume most of the screen | Dedicated modal-like navigation drawer, return focus and escape; compact records instead of shrinking a desktop table |
| Localization | Existing four-locale dictionaries and header handle language and preference | Reuse them, add localized workspace-only labels; avoid re-translating business content |

The old layout is functional; these are usability findings, not evidence that business operations failed. Original photographs were recovered from disposable TASK 24 staging browser artifact [15629020177](https://github.com/liiiiiiiit/hostel2/actions/runs/46920074652/artifacts/15629020177); same baseline source code (final baseline commit records evidence). ZIP SHA-256 `9b506b6fc68ac0557c61026a73282ae761eb8fdfbeb2f65edb36bf2c2293ddd4`. Screenshots represent synthetic data, not the production VPS.

## Implementation plan

1. Make the new admin layout separate from general provider/manager layout. Keep stable tab identifiers, existing header and auth logic.
2. Use local semantic CSS tokens, logical spacing and a dialog-like drawer. Group all existing entries, add direct links into already supported registry modules.
3. Share the overview summary in the shell, show attention items first and group all 25 real counts. Improve central record list and moderation without altering APIs, versioning or confirmation semantics.
4. Keep all specialized editors in place, visually harmonize their common elements, record limitations honestly.
5. Verify static, unit, integration and real browser workflows (three engines), measure bundles and retain actual evidence. Create draft PR; do not deploy or merge.
