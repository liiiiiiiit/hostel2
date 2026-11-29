# TASK 14 — Database integrity and architecture audit

Date: 2026-11-29 (Asia/Yerevan). Audit status: **PASS for executed isolated database gates; operational and browser acceptance PARTIAL**. Accepted Task 13 commit: `d885a778a56fc0d0b7540704519b4c3c30df982a`. Verified GitHub default remained `codex/12-production-readiness` at `a205c455a7df2f2fa33b211716698629ce63f689`. Child branch `codex/qa-task-14-database-persistence-20261129`; tested code commit `e07a360dadd2bfd41989fe64727f6417ce1f4c9d`. The report commit adds documentation only.

## Isolation and persistence authority

All execution used new, private temporary local file databases and local media with fake `.test` identities. The full-ecosystem harness uses `APP_ENV=testing`, `DEMO_TOOLS_ENABLED=true` for seeding only, `DEMO_MODE=false`, explicit local media, no outbound credentials, notification delivery disabled, and loopback HTTP. Its canonical private sandbox is validated by the existing demo tools. No production/staging service, file, data, credentials or real external provider was accessed. Browser-engine and live-VPS acceptance are not established.

| Layer inspected | Authority / observation |
| --- | --- |
| `server/database.ts` | Single SQLite/libSQL authoritative database; startup identity, migration ordering, verified schema, scoped transaction and write queue. Task 14 isolates the file-backed runtime writer to recover after lock timeout. |
| `server/relational-schema.ts` | Normalized core property, room, booking, finance, account, review, article, inquiry, association and settings tables. Various nested records remain JSON columns with row-level identity. |
| `server/relational-store.ts`, `repository.ts` | Scoped load/row-level delta flush via transaction. Native SQL modules operate on the same DB; public/private projections do not form a second data store. |
| `server/migrations.ts`, `relational-migration.ts`, `migration-verification.ts` | Legacy app_state/property/operation JSON conversion to v3; preserve recovery snapshots, compare complete migrated state and reject inconsistencies. |
| Module storage | `provider-accounts.ts`, `job-postings.ts`, `job-applications.ts`, `tours.ts`, `tour-bookings.ts`, `services.ts`, `job-seekers.ts`, `recruitment-storage.ts`, `moderation-storage.ts`, `rental-owner-storage.ts`, `service-provider-storage.ts`, `central-admin-storage.ts`, `release-storage.ts`: additive relational tables/indices or existing relation extensions. |
| Media | `media.ts`, `media-cleanup.ts`: local optimized bytes + `media_assets`, owner associations and durable deletion queue; optional Blob requires external configuration. Resume BLOBs live in private database rows. |
| Worker | `jobs.ts`, `notifications.ts`, `scripts/worker.ts`: scheduled transaction/outbox processing, expiry, cleanup and durable state. |
| Recovery | `storage-paths.ts`, `persistence.ts`, `backup-files.ts`, `backups.ts`, `scripts/backup.ts`, `ops/persistence`: verified encrypted backup, separate-target restore and opt-in managed migration guard. |

Dormant JSON compatibility code remains: `server/db.ts` contains getDb/saveDb for `data/yerevanhub.json`, but static import/call searches across active server/client/API/scripts found no caller. It is **not** the authoritative runtime store. `server/domain.ts` retains optional localStorage code for non-detached instances; every active Store construction in `database.ts`, preview, API, worker, demo materialization and rental owners passes `detached=true`. The React client uses `ApiStore` over HTTP. `localStorage` is used for language, theme and guest favorites; signed-in favorites are SQL-persisted. Comparison is deliberately local. No active business data write to the obsolete JSON file was identified. Do not delete compatibility/recovery files or archived tables without separate review.

## Storage path verification

| Context | Database | Media | Status |
| --- | --- | --- | --- |
| Task 14 actual source fixture | `file:/tmp/yh-task14-ecosystem-<unique>/staging.db` | `<same private root>/uploads` | VERIFIED; canonical guard, fresh local marker; fixture deleted after verification |
| Actual recovery fixture | `file:<private root>/recovery/restore.db` | `<private root>/recovery/media` | VERIFIED separate empty destination |
| Native regression fixtures | `file:/tmp/yh-task14-<unique>/test.db` | `<private root>/media` | VERIFIED |
| Managed production template | `file:/opt/hostel2/data/hostel.db` | `/opt/hostel2/media` | STATIC config only; `ops/persistence/production.env.example`, `storage-paths.ts` |
| Staging template | `file:/opt/hostel2-staging/data/staging.db` | `/opt/hostel2-staging/data/uploads` | STATIC config only; staging env/guards |
| Unmanaged development fallback | `file:data/hostel.db` | `data/uploads` | STATIC; not used for audit |

The ACTUAL deployed VPS database, media, backup directory, mount/permissions, worker and egress configuration remain **NOT RUN / owner-gated**. A template path is not evidence of the installed configuration. Never migrate or relocate deployment data on the basis of this local audit alone.

## Actual integrity checks on populated database

Source: final successful `scripts/task14-ecosystem-smoke.mjs` run (exit 0). The harness seeded the existing full demo ecosystem, added real API-created business records and restored an encrypted archive into an entirely distinct target. The 81 base tables catalogued by Task 13 plus two conditional demo tables yield 83 populated-source schema tables.

| Case | Preconditions / operation | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| D14-I01 | Newly seeded ecosystem, db:check | All version/readiness flags true, no missing schema/index | Versions 1,2,3; schemaReady=true; 90 explicit indexes; missingTables=[], missingIndexes=[] | PASS |
| D14-I02 | Before API writes: SQLite integrity_check / foreign_key_check | ok / empty | ok / 0 violations | PASS |
| D14-I03 | After API writes, worker and web restart | ok / empty | ok / 0 violations | PASS |
| D14-I04 | Separate restored DB | identical rows/relationships; ok / empty | all-row fingerprint equal; ok / 0 violations | PASS |
| D14-I05 | Provider logical orphan checks on each populated schema | zero orphans | jobsWithoutOwner=0, toursWithoutOwner=0, applicationsWithoutJob=0, bookingsWithoutTour=0, profilesWithoutUser=0 | PASS |
| D14-I06 | Module schema flags on each populated schema | all true | releaseReadiness, centralAdmin, serviceProviders, rentalOwners, moderation, recruitment, jobSeekers, authorization, mediaCleanup all true | PASS |

## Data-integrity coverage (executed native suite and dedicated fixture)

| Concern | Actual verification and reference | Result |
| --- | --- | --- |
| Primary and unique keys, required fields, deferred FK consistency | `relational.test.ts`: SQL constraints, stable keys, unique accounts, room references and request idempotency. `database-check.test.ts`: detects missing provider table and orphaned owner on disposable fixtures. | PASS |
| Duplicate registration | New Task14 race across two API instances: one persisted user ID and one credential, independent login works. | PASS |
| Ownership relationships | Existing rental/service owner, employer/recruitment, booking manager and authorization native fixtures exercise actual scoped records and reassignment history; seeded graph proves expected counts and relationships. | PASS (native, UI not verified) |
| Reservation/room/capacity/coupon references | Existing booking and coupon concurrency and lifecycle tests, plus new capacity/confirmation race (at most one conflicting change commits). | PASS |
| Jobs/application, tour booking, service request | Created via real app API from pre-existing eligible synthetic listings; identical retries return same receipt, corresponding DB count increases once; relation/integrity checks after restart and restore. | PASS |
| Historical records and archive/preservation | Existing moderation, relational, owner/provider and API tests retain booking agreements, status history, historical inquiry/app records and protect referenced media/rooms. | PASS |
| Invalid values and transitions | Zod input and domain transition/occupancy checks exercised by existing API, moderation, recruitment, pricing and date tests. | PASS |
| AMD integer precision and financial separation | New Task14 regression rejects fractional ledger amount at API boundary, writes exactly 12501 AMD as SQLite integer and accepts identical retry without a duplicate. Existing pricing/date tests verify rounding, date boundaries, fees and immutable pricing. | PASS |
| Four-language text | Synthetic profile contains Persian, English, Russian and Armenian; exact value survives independent login, app process restart, encrypted archive and restored app; legacy translation tests also pass. | PASS for persistence; translation quality NOT RUN |
| Media and review/coupon links | Source asset served over actual local API; recovered bytes identical by SHA-256; existing review eligibility, coupon redemption and deferred deletion tests passed. | PASS |

Native regression gate returned **287/287, zero failed/skipped**. Database integrity does not prove every possible semantic invariant: some historical logical references are not physical FKs, and SQLite INTEGER affinity alone is not universal domain validation. The application checks amounts/date rules and ownership; do not institute blanket new constraints until legacy data compatibility and business rules are reviewed. No schema or DB engine migration was required for the verified Task14 fix.

## Defect register / risk

| ID | Severity | Evidence | Status |
| --- | --- | --- | --- |
| T14-D01 | High | Local writer can remain unusable after bounded lock timeout, even once the lock is gone. Reproduced in two focused runs; subsequent independent write failed at commit. | FIXED on tested code commit, regression and full suite PASS. See [concurrency report](CONCURRENCY_REPORT.md). |
| T14-R01 | High gate | Real browser persistence/refresh and physical device checks blocked by missing Chromium/WebKit. | BLOCKED; repeat in disposable browser-equipped runner. |
| T14-R02 | High operational | Actual deployed data, filesystem, migration compatibility, scheduled/off-host recovery and provider credentials unverified. | Owner-gated NOT RUN. |
| T14-R03 | Medium maintenance | Dormant JSON code and archived legacy data remain; no active caller found. | Retain; review compatibility and documentation, not deletion. |
| T14-R04 | Medium | Native fixtures and actual separate-target local recovery do not validate WAN/libSQL service interruption, large production archive limits or storage hardware behavior. | Future operational/remote acceptance. |

This report is evidence for a disposable database and the exact tested commit, not production readiness. See [regression execution ledger](DATABASE_REGRESSION_TESTS.md).
