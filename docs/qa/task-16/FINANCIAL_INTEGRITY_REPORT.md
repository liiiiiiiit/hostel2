# Financial integrity and reviews

Tested isolated environment/commit: `HOSTEL_QA_REPORT.md`. Payment is recorded on-arrival only. No third-party online payment functionality added or exercised.

| ID | Preconditions / execution | Expected | Actual / evidence | Status |
|---|---|---|---|---|
| F16-01 | Private room 18,000 AMD×2 nights, 10% coupon | Base 36,000; discount 3,600; final 32,400 | Actual Task16 accepted booking `finalAmountAMD=32400` | PASS |
| F16-02 | Published pricing changes, accepted terms and commission rule | Original accepted snapshot/amount retained | `api.test.ts` double-room pricing and immutable accepted conditions; existing changes explicitly require consent | PASS |
| F16-03 | Optional services, before-dawn fees, cancellation rule | Extra fees excluded from discounts; frozen cancellation penalty | Existing previous-night/service/cancellation and pricing unit cases | PASS |
| F16-04 | One-night walk-in 5,000 AMD, completed; record payment twice with same request ID, refund 1,000, settlement 200 | Idempotent ledger; 3 entries; collection net 4,000; 10% commission 500; balance 300 | Actual HTTP and SQL assertions in Task16 second test | PASS |
| F16-05 | Fractional AMD adjustment, repeated integer ledger entry across two clients | Reject fraction; preserve 12,501 integer without duplicate | `task14-database.test.ts` checks SQLite storage type and rows | PASS |
| F16-06 | Commission settlement and adjustment | Reservation value not confused with cash; adjustment changes commission balance only | Existing `api.test.ts` financial collections and Task16 `financeSummary` values | PASS |
| F16-07 | Completed past booking, review submission and moderation | Eligible one-per-booking review; correct categories and public moderation | Existing API review test | PASS |
| F16-08 | Invalid/negative total, finance permissions, export and actual accounting workflow UI | No inappropriate totals or unauthorized visibility | Existing tests cover arithmetic/ordinary privacy and server input; UI export and actual staff workflow browser blocked | PARTIAL / BLOCKED |

The ledger records `property_payment`, `settlement`, `adjustment`, signed integer `amount_amd`, note, actor, date and request ID. Refunds are recorded as negative property-payment entries within accumulated-payment limits. Reservation value is the agreed booking total (the summary includes historical bookings), not collected revenue. Commission rules are frozen at booking time and expected commissions depend on confirmed/completed eligibility. Separate structured per-transaction payment method is not present; payment conditions are stored in the booking agreement and the ledger note can record method. Report this limitation for owner decision; do not invent a structured method or change accounting policy.
