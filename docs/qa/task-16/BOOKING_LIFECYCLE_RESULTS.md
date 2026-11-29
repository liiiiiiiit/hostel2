# Booking lifecycle — executed and remaining coverage

Environment and tested commit: see `HOSTEL_QA_REPORT.md`. Each case uses local synthetic data. HTTP calls are authenticated normally where applicable; private references are not logged. Browser route rendering is tracked separately.

| ID | Preconditions / execution | Expected | Actual and regression reference | Status |
|---|---|---|---|---|
| B16-01 | Published private room, two-night request, authenticated traveler vs independent guest client | 1 room for 2 guests; two pending requests possible, neither guarantees inventory | `task16-hostel.test.ts` second test: two rows, 1×2 nights×18,000 AMD; 10% coupon → 32,400 AMD | PASS |
| B16-02 | Submit identical accepted request again | Existing booking ID and no additional row | Same ID; exactly two rows including second distinct request | PASS |
| B16-03 | Two manager confirmations for last room simultaneously; then reject losing request | Exactly one confirmed, other remains rejectable | One successful confirmation; DB count one confirmed; loser rejected | PASS |
| B16-04 | Invalid/zero-night or non-calendar dates, incorrect occupancy, stale terms | Reject and preserve committed state | `pricing.test.ts`, `occupancy.test.ts`, `api.test.ts` double-room pricing and legacy occupancy cases | PASS |
| B16-05 | Active, disabled, minimum, exhausted, expired and instant comparisons for coupons | Only valid eligible codes accepted | `pricing.test.ts` coupon tests; `api.test.ts` known coupon redemption, single-use contention and better weekly discount; new valid one-use case | PASS (unit/API; not every invalid variant independently exercised via UI) |
| B16-06 | Accepted quote with minimum stay, daily override, weekly/monthly discounts, early arrival and optional services | Exclusive checkout, strongest discount only on accommodation, correct amount | `api.test.ts` calendar pricing, previous-night/service/cancellation case, booking change cases; `pricing.test.ts` | PASS |
| B16-07 | Confirm, reject, expire, cancel, complete, no-show | Only allowed transitions and appropriate stay event | Existing `domain.test.ts`, `api.test.ts` scheduled work, checked-in cancellation prevention and reception; Task16 complete after real check-in/out, valid telephone no-show persisted without check-in | PASS for covered operations; exhaustive transition-pair enumeration NOT RUN |
| B16-08 | Date/guest change proposal, approval then apply | Recheck capacity transactionally; no change until accepted | `api.test.ts` stay change, four discount change cases | PASS |
| B16-09 | Anonymous guest exact own tracking; authenticated traveler reload | Stored booking available without relying on UI memory | `api.test.ts` guest booking persists and private tracking; new `traveler.get` confirms stored own record | PASS (HTTP; visual BLOCKED) |
| B16-10 | Review completed past stay; pending or repeated review | Eligibility, one review per booking, moderation affects publication | `api.test.ts` only completed past stays, category reviews and moderation | PASS |
| B16-11 | Search for city, dates, guest count, female/private, price filters, save and compare | Correct filtered listings; UI refresh and responsive form | Native pricing/availability and public listing state verified; `browser-smoke.mjs`, responsive/iPad suites never launched | BLOCKED for visual end-to-end; localized UI filters INSPECTED |

## State-transition policy (source: `server/domain.ts`)

| Current | Allowed next |
|---|---|
| pending | confirmed, rejected, cancelled, expired |
| confirmed | cancelled, completed, no_show |
| rejected / cancelled / expired / completed / no_show | terminal |

An unchanged state is idempotent. Confirmation rechecks capacity; active checked-in stay cannot be cancelled or marked no-show to release a bed. Completion and no-show have actual reception/date constraints. A pending request is not a confirmed inventory hold; coupon use is reserved and decremented on qualifying rejection/cancellation/expiry. Booking changes use a proposal and authorized consent, then a second availability/version check.

No change to the business transition rules was made in this task.
