# Tour capacity and concurrency

## Existing inventory rule

For each `(tour_id, travel_date)` the committed headcount is the sum of guests for `pending` and `confirmed`; cancelled requests contribute zero. The database write transaction and conditional insert check current listing version, availability and capacity before creating a pending row. The existing capacity index and schema were retained. Edits refuse a capacity below any existing daily commitments. Reopening cancelled rows checks capacity again; stale booking status or tour version is rejected.

## Executed 20-place scenario

| Step | Confirmed guests | Pending guests | Remaining | Observed |
|---|---:|---:|---:|---|
| Book group of 10 and confirm | 10 | 0 | 10 | PASS |
| Book group of 5 | 10 | 5 | 5 | PASS |
| Request 6 | 10 | 5 | 5 | Rejected; explicitly not rate-limited |
| Try to reduce capacity to 14 | 10 | 5 | 5 | Rejected |
| Cancel pending five | 10 | 0 | 10 | PASS |
| Request six | 10 | 6 | 4 | PASS |
| Confirm six | 16 | 0 | 4 | PASS |
| Reopen cancelled five | 16 | 0 | 4 | Rejected, would total 21 |
| Cancel confirmed ten; reopen five | 11 | 0 | 9 | PASS; SQL used=11 and cancelled receipt tracked |

On the next date, separate group of 20 succeeds while the first date has 16 committed travelers. SQL grouped sums `[16,20]` observed before final status changes. Four historical booking rows survive restart, including cancellations. No negative or excessive headcount in tested cases.

## Race and isolation

- Separate provider A and B listings each capacity 3; A starts with 2 reserved. Two concurrent 1-person requests via independent HTTP clients compete: exactly one successful request; neither receives rate limit status. B independently reserves 3 for same date. Final SQL totals 3 and 3, provider A sees two bookings and B one.
- Stale listing version rejected after an administrator price edit, even on a different available date; actual totals unchanged.
- Existing regression `two API instances enforce the last tour spot and duplicate application request IDs atomically` passed independently in the full suite. It uses two API/Database instances against one disposable database: exactly one last-place reservation persists, sum=1.
- Existing legacy edit regression passed: omitting capacity does not reset the prior limit.

`PRAGMA integrity_check` = `ok`, `foreign_key_check` has zero rows in every new fixture. These are controlled concurrent business transactions, not a throughput benchmark or proof of capacity under all production workloads. No new migration or inventory subsystem.
