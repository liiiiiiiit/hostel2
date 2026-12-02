# Full-size cross-module journey

Executed `NODE_USE_ENV_PROXY=0 npm run --silent test:qa24-ecosystem` locally and same script (without local proxy workaround) on [CI](https://github.com/liiiiiiiit/hostel2/actions/runs/46920074652). New private temp DB/media, loopback only, no destination argument, clean child env. Actual `demo.ts seed --init --config <private generated JSON>` uses existing validated materialization and domain operations with controlled historical clock for seeded reviews. The harness then uses real HTTP on `server/dev.ts`, real separate actor sessions and SQL read-only assertions. Existing standalone Task14 mode retained.

| Entity | Requested | Validated target before subsequent new journey |
|---|---:|---:|
| Administrators | 2 | 2 |
| Hostel managers | 10 | 10 |
| Hostels | 20 | 20 |
| Room types | 80 | 80 |
| Rental owners | 50 | 50 |
| Rentals | 100 | 100 |
| Employers / jobs | 30 / 100 | 30 / 100 |
| Job seekers | 200 | 200 profiles |
| Tour providers / tours | 20 / 50 | 20 / 50 |
| Service providers / listings | 30 / 100 | 30 / 100 |
| Hostel reservations | 300 | 300 |
| Rental inquiries | 100 | 100 |
| Job applications | 300 | 300 |
| Tour bookings | 150 | 150 |
| Service requests | 150 | 150 |
| Articles / reviews / coupons | 50 / 100 / 20 | 50 / 100 / 20 |

Counts represent **synthetic batch** plus additional capability grants and extra admin, not misleading total DB counts; default unpublished sample records coexist (8 extra properties, 6 room types, 8 articles, 3 coupons). Generator provides active/pending/completed/cancelled/rejected mixes and review eligibility, but not every requested moderation state in every module; native/browser moderation matrix addresses remaining states. Capabilities can overlap one traveler/seeker identity. Owner/service profiles generated for first 10/5, extra permissions granted via normal authorized actions, not all extra providers own new listings. No duplicate or fabricated payment records.

Actual final traveler: new account, four-script profile (hy), saved hostel, valid coupon, one booking (identical retry), assigned multi-hostel manager confirms and capacity reduces one, traveler proposes/accepts date extension, manager applies/assigns physical unit, check-in/out, unique integer property-payment entry. Same-booking review attempted and refused: current rule requires agreed checkout date, even early actual departure. Do not falsify dates; admin publishes a separate eligible historical synthetic review and guest sees it. Existing eligible-review native regression covers submission; full same-booking submission after real date remains deferred.

Actual same-database marketplace: consented rental request → owner `coordinating`; application with one repeated reference → employer `shortlisted` → actual proposed interview → `accepted`; tour booking duplicate reference → legitimate provider `confirmed`; consented service request duplicate reference → provider `contacted`. Tracking confirms those exact states after fresh login and after restart/restore. Five business record deltas +1 each. Other lifecycle alternatives and new listing creation in distinct staging browser workflow, not a claim every alternate path ran on the large fixture.

| Source and recovered detail | Value |
|---|---:|
| Total users/credentials | 263 / 263 |
| Bookings/inquiries/applications/tour bookings/service requests | 301 / 101 / 301 / 151 / 151 |
| Finance entries/outbox | 1 / 15 (delivery disabled) |
| Snapshot tables / all rows | 84 / 26,489 |
| Duration locally / independently in CI | 40.760s / 34.586s |
| Archive CI bytes | 7,773,287 |

First partial large fixture [evidence](evidence/initial-large-seed-recovery.json) proved seed and five pending workflows; first extended run failed at `submitReview` HTTP 200 success=false due agreed checkout date (not security/finance/data defect). Final extended run [local](evidence/local-ecosystem.json), [CI](evidence/ci-ecosystem.json) records expected early-review refusal, successful historical review moderation and all remaining transitions. All private credentials, tokens and PII-like fixture data excluded from published evidence. Distinct test fixture cleanup does not remove retained sanitized reports.
