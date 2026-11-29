# TASK 14 — Migration and version compatibility

Tested code `e07a360dadd2bfd41989fe64727f6417ce1f4c9d`; accepted Task13 baseline `d885a778a56fc0d0b7540704519b4c3c30df982a`. All experiments use temporary synthetic/local files. No production migration or rollback executed, no deployment data copied, no schema change introduced by Task14.

## Migration chain audit

1. `migrations.ts` creates shared property records/media in schema v1, then operational records/auth tokens in v2. Old full application state is preserved while conversion proceeds.
2. `relational-migration.ts` v3 transaction renames earlier tables to `legacy_*_v2`, generates normalized schema from `relational-schema.ts`, flushes historic state and compares stable normalized migration projections before committing. It checks FK violations and preserves unresolved historical review references explicitly rather than inventing bookings.
3. Startup in `database.ts` runs the base v3 and module-specific provider/service, media cleanup, authorization, seeker/recruitment, moderation, owner/provider, central admin and release migrations. `module_migrations` records supplemental markers. The guarded demo schema is conditional on enabled isolated demo use.
4. `pendingMigrations`, `guardMigrations`, `requireCurrentRecovery` use a verified encrypted current recovery fingerprint when managed migration protection is configured. The guard is enforced before mutation; recovery or downgrade is not implicit.
5. A newer schema is refused rather than silently downgraded. Rollback compatibility is limited: provider accounts cannot safely be represented in v2 and existing rollback refuses destructive cascade.

## Executed evidence

The final full native suite returned 287/287. The following existing tests were independently executed in that run; they construct actual older SQLite snapshots, exercise migration/rollback, compare contents, and inject controlled failures in disposable files. They are not simply code-existence observations.

| Case | Fixture / execution reference | Expected result | Actual | Status |
| --- | --- | --- | --- | --- |
| D14-M01 | Full ecosystem CLI fresh initialization (script final run) | v1, v2, v3 plus ready modules | [1,2,3], schemaReady=true, missingTables/Indexes=[], index count 90 | PASS |
| D14-M02 | `migrations.test.ts`: legacy app_state, v1-v3; rollback & remigrate | Historical properties/private records and current changes retained | All assertions passed, latest edit preserved on re-migration | PASS |
| D14-M03 | `relational.test.ts`: v3 from legacy state, optional translated/media fields; legacy rollback/re-upgrade | Round-trip equivalence incl. unresolved historical references | stableJSON identical on upgrade; updated phone/article retained; FK 0 | PASS |
| D14-M04 | `relational.test.ts`: empty saved places, credentials and actual favorites | Empty defaults harmless; real values preserved | Passed, no FK violation | PASS |
| D14-M05 | `relational.test.ts`: invalid legacy duplicate data and real migration mismatch | Abort transaction; retain old schema and data; do not announce readiness | Migration failure rejected; original old tables retained; no v3 marker | PASS |
| D14-M06 | `provider-migration.test.ts`: prior provider-compatible SQLite fixture | Original rows and legacy credential material preserved | Full tested row equivalence | PASS |
| D14-M07 | `job-seekers.test.ts`, `recruitment.test.ts`, `moderation.test.ts`, `rental-owners.test.ts`, `service-providers.test.ts`, `central-admin.test.ts`, `release-readiness.test.ts`, `qa04-regressions.test.ts` | Additive modules preserve legacy rows, correct markers/indexes, rollback failure, support backup | Existing assertions passed; historical data/relations kept, injected failures roll back | PASS |
| D14-M08 | `persistence.test.ts`: guarded legacy migration/missing or stale recovery point and injected DDL failure | No unsafe migration; fresh verified recovery point authorizes only safe fixture migration | Expected refusals/rollback; verified recovery remains intact; legacy accounts/credentials/bookings persisted | PASS |
| D14-M09 | Full seeded 83-table DB, explicit `scripts/database.ts migrate` twice after first seed | Both succeed; fingerprint represents all table/index/media contents unchanged | Both exit 0, [1,2,3], unchangedFingerprint=true | PASS |
| D14-M10 | Separate new temporary future-version fixture with version 4 marker | Existing app refuses unsupported schema and leaves all data unchanged | `db:migrate` exit 1; complete before/after snapshot fingerprint equal | PASS (expected refusal) |
| D14-M11 | `relational.test.ts`: legacy downgrade with provider profiles | No silent destructive downgrade | Existing refusal test passed, records preserved | PASS |
| D14-M12 | Populated source and separate recovered DB | No missing indexes/tables, SQLite and logical integrity | `integrity_check=ok`, `foreign_key_check=0`, module flags true, 5 provider orphan counts all zero | PASS |

The tests reach older schema formats using synthetic legacy snapshots and existing rollback/re-migrate functions. No old application binary, real migration of the installed VPS DB, or cross-release deployment rollback was executed. Browser/release acceptance remains separate.

## Exact shell entry points

`env -i PATH="$PATH" LANG=C.UTF-8 npm test` (final exit 0), plus `env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx scripts/task14-ecosystem-smoke.mjs` (final exit 0). Internally the harness invokes `node --import tsx scripts/demo.ts seed --init --seed task14-complete-ecosystem`, `node --import tsx scripts/database.ts migrate` twice on the populated fixture, `node --import tsx scripts/database.ts check`, and repeats migration on a separate temporary fixture to verify expected newer-schema refusal. All subprocess environment paths/keys are private fixture-generated, never a live deployment URL. Expected refusal is exit 1 and matched fingerprint; every positive migration is exit 0. See regression ledger for baseline and intermediate failures.

## Remaining risks

- The live VPS may have earlier migrations, older optional modules or historical inconsistent rows not represented in fixtures. The current source-specific migration guards and actual isolated validation do not certify those unknown records.
- Managed production storage/migration recovery configuration must be verified by the operator with a current encrypted backup and approved downtime before applying any version. No owner approval was granted here.
- Existing rollback limitations are intentional; do not delete newer module data to force compatibility. No change to migrations, DDL, versions or schema engine was made for the lock recovery fix.
