# Capacity and concurrency test report

All native operations target disposable local SQLite/libSQL instances through actual transactions. See `HOSTEL_QA_REPORT.md` for commit/environment.

| ID | Preconditions / execution | Expected | Actual / reference | Result |
|---|---|---|---|---|
| C16-01 | 1 private unit, 2 overlapping pending requests; Promise.all manager confirms | At most one confirmation | Exactly one success, DB exactly one confirmed; native Task16 second case | PASS |
| C16-02 | Last private room across independent API/database instances | No overbooking | Existing native `api.test.ts` independent instances test | PASS |
| C16-03 | Concurrent reduction to zero vs confirmation | Exactly one accepted action, committed quantity fits capacity | `task14-database.test.ts` persisted DB rows/capacity, integer ledger | PASS |
| C16-04 | Same-day checkout/check-in and overlapping nights | Checkout exclusive; peak rather than sum of separate disjoint dates | `pricing.test.ts` and native booking tests; existing `qa04-regressions.test.ts` overdue inventory | PASS in tested bounds |
| C16-05 | Maintenance plus active commitments | Block capacity subtracts from daily inventory; reducing below commitments refused | `api.test.ts` room capacity edits; Task16 manager reduction to 0 rejected | PASS |
| C16-06 | Overdue guest physically in bed F1 with spare F2; block F1 today | Refuse the specific occupied unit, no block row | Before: success unexpectedly true (FAIL). After: false, 0 block rows, spare F2 allocated, actual checkout then valid block with one join row | PASS after fix |
| C16-07 | Two requests redeem last coupon through independent API instances | Single accepted redemption | Existing `api.test.ts` single-use concurrent coupon test | PASS |
| C16-08 | Concurrent stale property version edits and inventory change | At most one accepted writer; historical committed records intact | Existing `api.test.ts` versioned edits plus Task14 transactional guard | PASS |
| C16-09 | Production-like load or real traffic contention | Defined latency/throughput SLA | No load tests against deployment; no measurements in this task | NOT RUN |

`remainingCapacity` accounts for daily overrides, confirmed inventory, maintenance, and occupancy projected to today for an overdue check-in. The fixed `unitsAvailable` now shares that projection, using the same Yerevan day from the injected operation clock. The stricter physical-occupancy guard during actual arrival/relocation still applies. Future scheduled inventory is not permanently removed by an overdue stay; recheck at actual check-in remains necessary. The agreed check-in/check-out dates are not rewritten by the projection, and no new charge is introduced.

Data checks on both new fixtures: `PRAGMA integrity_check` gives `ok`; `PRAGMA foreign_key_check` returns `[]`. The new cycle tests two competing clients with real HTTP/SQLite operations; not a large-scale load or multi-VPS benchmark.
