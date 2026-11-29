# TASK 14 — Persistence and process lifecycle results

Tested code: `e07a360dadd2bfd41989fe64727f6417ce1f4c9d`. Executed `env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx scripts/task14-ecosystem-smoke.mjs` (final exit 0). The harness accepts no external targets, creates a 0700 temporary root, generates fake credentials/backup key in memory/private files, validates the isolated demo marker and paths, disables external notifications, uses loopback only, and deletes only its own generated sandbox after checks. No credentials, session cookie, private receipt, resumes or private records are printed. Full source+media recovery is separately described in [BACKUP_RESTORE_REPORT.md](BACKUP_RESTORE_REPORT.md).

## Fixture and actual seed result

Used the existing `scripts/demo.ts seed --init --seed task14-complete-ecosystem`, not a simulated JSON browser dataset. Existing demo materialization calls domain services and commits relational records. Final seed output:

| Module | Synthetic count |
| --- | ---: |
| Hostel managers | 10 |
| Hostels | 15 |
| Room types / physical units | 60 / 240 |
| Travelers | 30 |
| Rentals and rental inquiries | 20 / 30 |
| Employers / applicants | 15 / 40 |
| Jobs / applications | 30 / 80 |
| Tour providers / tours / bookings | 10 / 20 / 40 |
| Services / service requests | 40 / 30 |
| Hostel reservations | 60 |
| Articles / reviews / coupons | 20 / 40 / 10 |
| Provenance-tracked synthetic records | 4285 |

The complete fixture also contains rental-owner, service-provider, private job seeker and consented ownership relationships, moderation states and related events per the existing default recipe. Conditional demo tables add to the base schema. The existing native `demo.test.ts` asserts the precise component counts (65 synthetic identities and credentials, 10 rental owners, 5 service providers, 30 job profiles, 3 private PDFs, etc.) and preserves every baseline record, not just counts. The actual aggregate table totals below include the bootstrap account and retained sample/draft baseline rows; these are not claimed to be exclusively new demo batch rows.

Replay of the exact batch returned `imported=false`; CLI validation returned `valid=true`. Full relational fingerprint and media were unchanged across two repeated migration runs before API changes. After intentionally editing through regular APIs, no claim is made that provenance cleanup should remove those edited records automatically.

## Actual API actions, independent state and restart

Precondition: seeded published/eligible catalogue with available room/inventory. Server started as a separate Node/Express process using the built client, real local DB and media. The harness chose eligible public records from the actual GET response and used existing business APIs; write assertions and explicit record counts run after all steps. It did not modify application state via direct SQL to create the six new user/business records.

| ID | Execution steps | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| D14-P01 | Register new synthetic traveler, update profile with multilingual string, set locale, disable personal emails | Persistent account/profile | Account ID, four-script string and Armenian language persist in refreshed state and restored login | PASS |
| D14-P02 | Create eligible hostel booking through API, save hostel as favorite | Booking and account favorite persist | Both present in subsequent authenticated state and after separate recovery | PASS |
| D14-P03 | Guest rental inquiry | Persist inquiry and valid private receipt | New row, receipt resolves after restart/restore | PASS |
| D14-P04 | Apply to eligible job through authenticated API with consent; repeat identical submission | One committed application | Same reference returned twice; exactly one new row; tracking status `received` | PASS |
| D14-P05 | Request eligible tour; repeat same request ID | One committed booking | Same reference; exactly one row; tracking status `pending` | PASS |
| D14-P06 | Request eligible service; repeat same request ID | One committed request and status | Same reference, exactly one row; tracking returned `new` | PASS |
| D14-P07 | Fresh HTTP GET, logout, new independent cookie jar login | Server owns record identity regardless of client cache | Same account ID, profile, booking, favorites, job/tour/service/rental statuses obtained; no shared local storage | PASS (HTTP-level) |
| D14-P08 | Concurrent web profile update and isolated worker subprocess; start second `worker --once` process | No lost record, actual worker restarts | Both child invocations and web mutation succeeded; notifications disabled | PASS |
| D14-P09 | Stop web process, invoke full `npm run build` again, start fresh process using same fixture DB/media | Persist sessions and records across rebuild/restart | Prior cookie still resolves same account; all five business records, profile and favorite still present | PASS |
| D14-P10 | Shut down source, verified encrypted backup; restore into separate target; start app on recovered DB/media and login with synthetic account | Same persisted account and real behavior, independent recovery | Same identities/statuses, Unicode, favorite, all five business records, registered media byte hash and historic extra media | PASS |
| D14-P11 | Actual browser refresh and another rendered browser / physical device | Complete DOM-driven workflow | Chromium/WebKit binaries unavailable; scripts exit 1 before asserted UI | BLOCKED |
| D14-P12 | Application binary version upgrade, real deployment restart / remote response loss | Owner-approved deployed acceptance | Legacy schema migrations tested in local fixtures; front-end full rebuild tested. No old deployed binary or live remote provider switched. | NOT RUN for actual deployment/binary change |

## Observed persistent counts

| Table | After seed | After new API records, worker and restart | Recovered |
| --- | ---: | ---: | ---: |
| users | 66 | 67 | 67 |
| user_credentials | 66 | 67 | 67 |
| properties | 43 | 43 | 43 |
| room_types | 66 | 66 | 66 |
| bookings | 60 | 61 | 61 |
| rental_inquiries | 30 | 31 | 31 |
| job_postings | 30 | 30 | 30 |
| job_applications | 80 | 81 | 81 |
| tour_listings | 20 | 20 | 20 |
| tour_bookings | 40 | 41 | 41 |
| service_listings | 40 | 40 | 40 |
| service_requests | 30 | 31 | 31 |
| reviews | 40 | 40 | 40 |
| coupons | 13 | 13 | 13 |
| articles | 28 | 28 | 28 |
| media_assets | 1 | 1 | 1 |
| job_seeker_documents | 3 | 3 | 3 |
| demo_records | 4285 | 4285 | 4285 |

Counts do not substitute for contents: all recovered SQL rows and index definitions and media/extra files were fingerprint-compared before recovered login/worker activity. Source and recovery schema `integrity_check=ok`, `foreign_key_check=0`, provider logical orphan counts all zero. Exact row-count equality checked in harness. Native suites additionally verify independent DB reopen, bootstrap doesn't reset existing password credentials, session and recovery behavior, scoped delta writes, old data compatibility and media references.

## Browser-state authority and limitations

`ApiStore` is a client cache with ordered mutation queue and revision suppression. Durable user data, profile, saved places, reservations and provider workflows are in server DB. The harness fresh HTTP requests and distinct cookie containers simulate browser network/session semantics; they are **not** Playwright browser E2E. Guest saved places, comparison, language and theme retain intentional client-local behavior. No production main/test hostname used. Full browser and physical-device checks, deployments and actual remote libSQL network disconnect remain unverified. The genuine abrupt local SQLite process interruption test is documented in [CONCURRENCY_REPORT.md](CONCURRENCY_REPORT.md).
