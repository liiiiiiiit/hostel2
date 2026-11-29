# Task 16 — Hostel QA report

## Scope and evidence identity

- Repository: `liiiiiiiit/hostel2`. Verified remote default at task start: `codex/qa-task-15-security-review-20261129`, `6bae489df009a1f7699605ef1b14f9b03e4242fd`.
- Dedicated local child: `codex/qa-task-16-hostel-booking-20261129`. Product correction: `af9a9f1aaa2ab6cf8da764937cd71e9c501f2f37`; tested implementation and expanded regression commit: `368bd310bf8718124caad9d3626069e23c6f79c6` (report commit follows it).
- Runtime: Node 24.22.3, npm 11.19.1; existing node_modules. React/TypeScript/Vite, Express, SQLite/libSQL unchanged. Local loopback Express API; separate temporary file databases/contents; testing environment, no external credentials. New fixture explicitly disables delivery, creates random credentials, and cleans only its own temporary directory. Existing provider failure tests mock their external provider; no real external notification delivery.
- Production/staging: **NOT RUN**. No authorization for a staging deployment/modification; no production or staging data, website probes, or deployed-server checks.
- Evidence levels: PASS = assertion executed and met; FAIL = actual assertion failed; BLOCKED = prerequisite unavailable; INSPECTED = source review only; NOT RUN = unexecuted. Native API HTTP tests are not browser E2E.

## Architecture and property inventory

| ID | Scope / preconditions & operation | Expected | Actual / evidence | Result |
|---|---|---|---|---|
| H16-01 | Fresh isolated admin creates three translated hostels; two independent managers assigned A+B and C respectively | Valid persisted properties, separate assignment, only published A/B in public state | `task16-hostel.test.ts` second case; public listing IDs exactly A/B; both managers set dates on their assigned properties | PASS |
| H16-02 | Admin creates/edits valid female beds, private rooms, translations, draft/public state, media and map | Incomplete inventory denied publication; preview is not bookable | `api.test.ts` property creation, invalid publication, explicit preview, location moderation, and image upload cases | PASS (API); visual BLOCKED |
| H16-03 | Check room reduction/removal and historical booking references | Keep history, refuse incompatibility, accept valid capacity edits | `api.test.ts` pending/completed/released-block room removal, pending agreements and maintenance capacity edits | PASS |
| H16-04 | Verify public hostel details, discovery filters, availability, pricing, saved/compare and responsive form | Search/availability matches selected dates and booking unit; readable UI in all languages | `HostelsView`, `HomeView`, `HostelDetailView`, `SavedPlacesView`, `src/utils/pricing`, `occupancy`, `dates`; native capacity/quote covered, browser assertions blocked | INSPECTED / BLOCKED |
| H16-05 | Guest and traveler reservations, pending requests, confirmation, retry and coupon | Exact amounts, one winner for one unit, duplicate request resolves same reservation | New integration test and existing native cases; see lifecycle/capacity reports | PASS |
| H16-06 | Reception allocation, overdue occupancy, maintenance, check-in/out | Same physical unit cannot be occupied and blocked; actual checkout releases it | Reproduced original failure; corrected and re-tested; see defect register below | PASS after fix |
| H16-07 | Finance, frozen agreement, adjustments, actual collections and refund | Integer AMD and separate agreed/collected values | New lifecycle and existing finance/pricing tests; see financial report | PASS |
| H16-08 | Review and notification workflow, arrival information | Completed eligible bookings only; moderated publication; no notification dependency on committed booking | Existing integration suite; public response/privacy and mocked provider test results in companion reports | PASS (local/mocked as noted) |
| H16-09 | Real devices and actual deployment | Booking, calendar, map links, uploaded media and responsive layout operate on actual runtime | Required browser gates cannot launch engine; no deployed verification | BLOCKED / NOT RUN |

### Source mapping

| Layer | Relevant locations |
|---|---|
| Public discovery | `src/views/HomeView.tsx`, `HostelsView.tsx`, `HostelDetailView.tsx`, `SavedPlacesView.tsx`, `src/services/store.ts` |
| Admin/manager | `src/views/AdminPanelView.tsx`, `ManagerPanelView.tsx` (manager workspace), `src/components/PropertyManagementPanel.tsx`, `ReceptionPanel.tsx`, `BookingWorkflow.tsx`, `FinancePanel.tsx` |
| Domain/API | `server/api.ts`, `domain.ts`, `operations.ts`, `repository.ts`, `authorization.ts`, `moderation.ts`, `jobs.ts`, `notifications.ts` |
| Persistence | `server/database.ts`, `relational-schema.ts`, `relational-store.ts`, `migrations.ts`; `properties`, `room_types`, `physical_units`, `bookings`, `booking_units`, `capacity_overrides`, `unit_blocks`, `unit_block_units`, `finance_entries`, `reviews`, `coupons`, `outbox` |
| Shared helpers | `src/utils/pricing.ts`, `dates.ts`, `occupancy.ts`, `finance.ts`; tests with corresponding `.test.ts` |

The primary roles remain administrator, hostel manager with assigned hostel IDs, traveler and guest. Existing moderation, scoped API state, and database write queue are reused. No second reservation system, DDL migration, payment integration, or changed authorization introduced.

## Defect register and disposition

| ID / severity | Reproduction, expected vs actual | Root cause | Remediation and evidence |
|---|---|---|---|
| D16-01 **High** | Confirm a dorm stay on one of two beds; record check-in with historical controlled clock; scheduled checkout passes without actual checkout; attempt same-day maintenance on that specific occupied bed. Expected rejection. Actual success (`true !== false`) even though aggregate availability counts the occupant. Risk: staff schedules maintenance on occupied unit; allocation also used same outdated range. | `unitsAvailable` tested scheduled dates only unless the target booking was already checked in. It did not use the existing effective inventory date logic. | `server/operations.ts` uses `inventoryBookings` with operation clock for all unit checks, keeps the existing stricter actual check-in guard. Regression asserts no block row written; occupied unit assignment rejected, spare is assignable; after old guest checks out the original bed can be blocked. New tests PASS. No changes to agreed dates/charges. |
| D16-02 **Medium (source-confirmed, browser validation pending)** | Today's reception calendar lists available-count computed using effective inventory, but reservation row uses scheduled `checkOut > day`; overdue guest omitted and detailed reception list excludes their booking when past checkout. Expected same guest shown and checkout still accessible. Browser not executable; source shows divergent predicates. | `ReceptionPanel.tsx` used original scheduled bounds for display and workflow card filter. | Reuse shared effective inventory for table, keep actively checked-in overdue cards visible on current/past date. Original agreement dates remain displayed. Added browser regression for visible guest, block rejection and checkout; TypeScript/build PASS, visual test BLOCKED. |
| R16-01 **Medium risk** | Main build chunk exceeds Vite 500 kB warning. Performance not measured. | Existing bundle composition. | No unrelated optimization change; benchmark in isolated performance QA. |
| R16-02 **High release-validation blocker** | Chromium binary missing; WebKit package absent. | Environment prerequisite, not demonstrated application failure. | Run all browser/device gates in configured CI or authorized local browser runtime before release. |
| R16-03 **Medium capability limitation** | Ledger has kind, amount and note; no separate structured method field for each collection. | Existing cash/on-arrival agreement and ledger model. | Report only; owner must decide whether structured method reporting is needed. No online payment introduced. |

## Original failure evidence (sanitized)

Clean-room focused run before patch: `1 pass, 1 fail`, exit `1`.

```text
✖ QA16: occupied overdue bed cannot be blocked or allocated today despite a spare bed
AssertionError: occupied bed must not be blocked
true !== false
actual: true, expected: false
✔ QA16: three properties, two managers, pending competition, coupon, reception and integer finance persist
```

After patch, unchanged focused assertions: `2 tests, 2 pass, 0 fail`, exit `0`. New isolated fixtures both assert `PRAGMA integrity_check = ok` and `PRAGMA foreign_key_check` returns zero rows. The historic stay is generated via actual domain and reception operations on a controlled clock; all following maintenance/assignment/checkout commands go through the loopback HTTP API.

See [booking](BOOKING_LIFECYCLE_RESULTS.md), [capacity](CAPACITY_CONCURRENCY_REPORT.md), [reception](RECEPTION_TEST_RESULTS.md), [finance](FINANCIAL_INTEGRITY_REPORT.md), and [gate ledger](HOSTEL_E2E_RESULTS.md). Remaining browser/deployed limitations are not production readiness evidence.
