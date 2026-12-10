# Database and recovery safety

`server/db.ts` was a detached file-based prototype for `data/yerevanhub.json`. Git tracked its TypeScript source. Migration v1/v2 reads historic JSON records inside SQLite (`app_state`, `migration_backups`, properties and operational records). Migration v3 moves those SQLite records into the relational schema. Those migrations do not visit the standalone JSON path, and all migration/recovery files and schema objects remain in the branch.

Tests used temporary SQLite targets, local media paths and synthetic accounts. No production or staging database, upload directory, backup archive or credentials were read or modified. No migration was added. Primary/foreign keys, indexes, unique constraints, transaction code and write-queue logic are identical to the baseline.

Both empty-fixture migrations recorded versions 1, 2 and 3. Both `db:check` runs found 92 indexes, zero foreign-key violations, and SQLite `integrity_check = ok`. Module readiness includes the pre-existing `marketing-v1` migration and the prior release/readiness flags. Both full-sized QA24 ecosystem runs exercised persistence, notification worker behavior, verified backup and a separate-target restoration, then checked integrity and record counts. See [test results](REGRESSION_TEST_RESULTS.md).
