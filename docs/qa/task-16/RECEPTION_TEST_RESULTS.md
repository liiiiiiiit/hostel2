# Reception operations and privacy

Tested local environment and commit: `HOSTEL_QA_REPORT.md`.

| ID | Preconditions / execution | Expected | Actual / evidence | Status |
|---|---|---|---|---|
| R16-01 | Assigned manager creates walk-in; admin creates telephone reservation | Confirmed, correct source, valid quantity, idempotent | New fixture and existing `api.test.ts` external reception case | PASS |
| R16-02 | Check-out before check-in; then assign, arrive, check out | Invalid sequence refused; valid sequence completes, timestamps/history | New integration and existing reception cases | PASS |
| R16-03 | Attempt to assign a maintenance or occupied physical unit | Refusal, no partially changed assignment | Existing maintenance test; new overdue/spare regression | PASS after correction |
| R16-04 | Guest still occupying unit after agreed departure; actual checkout | Occupancy retained until real departure, maintenance then available | Controlled historical domain fixture; real current API rejects block/assignment; actual checkout and maintenance then persist | PASS |
| R16-05 | Active stay cancellation / no-show after check-in; valid telephone booking where guest never arrived | Reject invalid action without releasing occupancy; persist valid no-show without check-in | Existing checked-in cancellation/reception tests; new Task16 case explicitly verifies persisted `no_show` and null `checked_in_at` | PASS |
| R16-06 | Extension and guest approval | A proposal alone cannot change reservation; final capacity recheck | Existing stay change test | PASS |
| R16-07 | Compare admin/manager API state and DB | Correct multi-property assignment, status and stored allocation/ledger | New fixture and existing scoped API test | PASS (HTTP/SQL, visual BLOCKED) |
| R16-08 | Current calendar row and reception card for an overdue guest | Physical occupancy visible and checkout actionable | Source-confirmed display discrepancy fixed; browser smoke adds actual current-day guest row, blocked maintenance attempt, and checkout; browser binary unavailable | BLOCKED visual validation; build/lint PASS |
| R16-09 | Ordinary authorized receipt, public browsing and own-account state | Private arrival details and finance not present in public state; correct authorized scope | Existing public/booking action privacy tests, ordinary own traveler read; new fixture anonymous bookings empty | PASS (native); no offensive probing performed in this task |
| R16-10 | Provider slow/failure, queued notification processing | Booking commit independent of delivery; no fabricated successful notification | `api.test.ts` booking response while optional provider waiting, scheduled reminder/expiry; `notifications.test.ts` interrupted and concurrent worker cases; mocked provider only | PASS in tests, actual notification provider NOT RUN |

**D16-01**: maintenance/assignment used scheduled rather than effective occupancy. Refused before any new persisted block is created; exactly one block-unit join row permitted only after checkout. Severity High.

**D16-02**: current calendar and checkout workflow previously excluded an overdue occupant based on scheduled end. Display now uses effective inventory and retains actively checked-in rows; source-reviewed only until browser gate is available. Original date fields remain unchanged. No screenshots exist because the browsers did not start.
