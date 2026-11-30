# TASK 21 — Unified central administration and moderation QA

Date: 2026-11-30 (Asia/Yerevan). **Native/API and isolated browser CI PASS.** Base default `codex/qa-task-20-services-20261130`, `374d8bba5deb5976014cc0c14e7eb500d2a66ffb`. QA branch `codex/qa-task-21-central-admin-20261130`; tested local commit `8357936f2f34bc7a100b49feffeaa93cfd5f5b1e`, GitHub code commit `52cfe79fba7a3e35258c6a3cc7c900449c244898`, exact same tree `c35e7d74c52cd1a182e3d6542bfddf8c58f6bd4c`. Four CI workflows succeeded on PR #25 head `e0fa12fb21adcb21df39b904e4983b31361ab6bc` (same code with reports). Standalone MASTER QA file not present; explicit Task21 scope and prior isolation/evidence conventions applied. No production or VPS access; no database migration, dependency change, role broadening, live deployment, or real customer data.

## Architecture

- Central read paths: `central-admin-routes.ts`, `central-admin-registry.ts`, `central-admin.ts`, `central-admin-health.ts`. `AdminPanelView` switches between bounded central shell and authorized specialized editors.
- 25 allowlisted modules; existing account authorization, moderation, finance, media and demo workflows remain authoritative. Central writes reuse existing actions rather than duplicating domain rules.
- `moderation.ts`, `moderation-storage.ts`, `src/types/moderation.ts`: seven content types, eight states; canonical moderation metadata plus historical fallback.
- Existing admin case/activity records, category-specific import, bounded export, backup receipt health and demo tooling are retained.

## Findings and corrections

| ID | Evidence before correction | Correction / regression |
|---|---|---|
| D21-01 | A malformed or missing historical receipt/archive caused the whole backup health scan to return `unavailable`, count 0, even with an independently valid receipt. Actual red test. | Validate each receipt separately; ignore individual stale/malformed records, keep valid receipts, root failure still unavailable. Receipt still not proof of current recoverability. Red→green; independently verify intact archive. |
| D21-02 | Legacy recruitment draft displayed pending review in registry; legacy unapproved published-intent tour displayed draft, not pending review. Actual red test compared registry and moderation. | Shared legacy SQL status projections across registry, moderation queue and summary. Canonical metadata remains authoritative. No publication/authorization change. Red→green. |
| D21-03 | Source inspection found selected record target retained when reopening general Cases menu, prepopulating the form with previous record. | Contextual navigation explicitly passes target; general Cases clears it and remounts targeted form. New actual browser regression passed in staging CI. |

## Result summary

7 new regressions, 320 total native tests PASS; 448 moderation pairs (273 permitted, 175 rejected); 1001 synthetic user records, deterministic tie ordering, bounded output and Unicode search; isolated finance, booking/request, historical archival, import and backup receipt tests pass. Actual CI logs confirm all 37 administrator menu entries, all 25 registry modules, 432 central-admin and 72 moderation locale/theme/viewport layouts, settings, media, exports/imports and restart/recovery. See the [execution ledger](ADMIN_E2E_RESULTS.md) for direct links and limits.

The existing overview has total record counts, pending bookings/moderation, open support/reports, unread activity, agreed reservation amounts and notification-queue data. Status-stratified accounts/requests/applications are available through registry filters, and actual collections through Finance; no unsupported aggregate widget or generic import/backup execution UI assumed. Specialized editors remain separate from registry projections. Historical records retained.
