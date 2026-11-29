# TASK 14 — Regression test inventory and execution ledger

Date: 2026-11-29 (Asia/Yerevan). Default GitHub SHA verified `a205c455a7df2f2fa33b211716698629ce63f689`; accepted Task 13 local parent `d885a778a56fc0d0b7540704519b4c3c30df982a`; dedicated child `codex/qa-task-14-database-persistence-20261129`. Tested code `e07a360dadd2bfd41989fe64727f6417ce1f4c9d`. The succeeding documentation-only commit is recorded in Git history. This audit reuses the pinned dependencies installed at TASK13; no dependency/lockfile change. Node v24.22.3/npm 11.19.1; Linux; private local fixtures, no live staging/production access or deployment.

## New regression assets

| File | Actual coverage |
| --- | --- |
| `server/task14-database.test.ts` | Four native regression cases: concurrent account duplication, concurrent capacity/confirmation and exact financial integer/idempotency, killed transaction with atomic rollback and reopen, lock timeout and fresh write on recovered writer with active reader preserved. New tests are picked up by unchanged `npm test` glob. |
| `scripts/task14-ecosystem-smoke.mjs` | Complete real default synthetic ecosystem, idempotent seed replay, repeated migration fingerprints, newer-schema refusal, real separate Node web processes/API writes, independent sessions, concurrent worker/web, rebuild/restart, encrypted verified backup, corrupt archive rejection, exact separate recovery and restored-app behavior/media checks. It accepts no external target parameters and always creates/deletes its own private temporary directory. |

The only product change is in `server/database.ts`: dedicated serialized file-backed writer and bounded local connection timeout; discard a failed busy/locked writer without restarting or replaying a business action, while preserving regular readers and other connection modes. No DB architecture replacement, DDL/version change, role permissions or business rules altered. `Database.openTransaction` is the actual transaction acquisition seam (application business callers remain on `sqlTransaction`).

Three existing test files were **instrumentation-only** adapted (`demo.test.ts`, `qa04-regressions.test.ts`, `relational.test.ts`) after preserving the intermediate failure report. The same injected late service/mutation commit failures and exact changed-row write tracing are now attached to actual runtime transaction acquisition rather than `db.client.transaction`, which no longer represented the file-backed writer. No expected result, assertion, failure injection, coverage or test case was removed, bypassed or weakened. Targeted re-run proved all four previously failing assertions and their surrounding tests are still exercised.

## Execution ledger (first failure evidence retained)

All major commands below execute exactly the source/tests indicated. Exit codes recorded independently; browser failures before launch are BLOCKED, not product PASS. Intentional expected-refusal commands are PASS only when rejection and preservation were actually asserted.

| ID | Command / phase | Actual | Exit | Status |
| --- | --- | --- | ---: | --- |
| R14-001 | `git ls-remote --symref origin HEAD`, clean branch check and child switch | Default SHA unchanged; accepted Task13 ancestry retained | 0 | PASS |
| R14-002 | First `node --import tsx --test server/task14-database.test.ts` against unmodified database code | 2 passed, 1 failed: post-lock fresh commit fails | 1 | FAIL (verified defect) |
| R14-003 | `node --import tsx --test --test-name-pattern='separate-process lock' server/task14-database.test.ts` | Reproduced timeout 5018 ms, rollback confirmed, fresh commit SQLITE_BUSY | 1 | FAIL (reproduced) |
| R14-004 | Initial writer fix + same focused native tests | 3/3 passed; timeout ~5010 ms then fresh write succeeds | 0 | PASS |
| R14-005 | `npm run lint` after writer fix | Both TypeScript projects | 0 | PASS |
| R14-006 | Initial complete ecosystem smoke after writer fix | Actual full seed/restart/recovery completed, 83 tables and 8789 rows verified | 0 | PASS |
| R14-007 | Intermediate `npm test` before hooking tracing to actual writer | 286 cases, 4 failed due obsolete test injection/tracing target | 1 | FAIL (instrumentation; evidence below) |
| R14-008 | `node --import tsx --test server/task14-database.test.ts server/demo.test.ts server/qa04-regressions.test.ts server/relational.test.ts` after instrumentation and capacity case | 34/34, no failures/skips; original injection failures and row-count assertions execute | 0 | PASS |
| R14-009 | Final `npm run lint` | Both TypeScript projects | 0 | PASS |
| R14-010 | Final `npm test` (includes exact AMD assertion) | **287/287 pass, 0 fail, 0 skipped/cancelled/todo**, 37517.293594 ms | 0 | PASS |
| R14-011 | Final `node --import tsx scripts/task14-ecosystem-smoke.mjs` | Actual seed/API/repeated migration/restart/recovery, original/newer version fingerprint checks, corrupted archive refusal; all assertions pass | 0 | PASS |
| R14-012 | Two actual `npm run build` executions within final smoke | Frontend rebuilt; process restarted on same DB; state intact | 0,0 | PASS |
| R14-013 | `npm run test:built` | Production-mode HTML + 12 asset HTTP responses, identity/no staging banner leakage | 0 | PASS |
| R14-014 | `npm run test:browser` | Chromium wrapper cannot launch real executable | 1 | BLOCKED |
| R14-015 | `npm run test:responsive` | Build succeeds; Chromium unavailable | 1 | BLOCKED |
| R14-016 | `npm run test:ipad` | Build succeeds; WebKit path absent | 1 | BLOCKED |
| R14-017 | `npm run test:hero` | Build succeeds; Chromium unavailable | 1 | BLOCKED |
| R14-018 | `npm run test:providers`, `test:services`, `test:header` | All fail before browser assertions, missing Chromium binary | 1,1,1 | BLOCKED |
| R14-019 | `npm run test:isolation` | 10/10, no fail | 0 | PASS |
| R14-020 | `scripts/database.ts check` invoked as subprocess on freshly seeded, final populated, and restored DB | 3 checks, all integrity ok, FK 0, readiness true, five provider logical orphans 0 | 0,0,0 | PASS |
| R14-021 | `npm run test:release-load` preliminary and final isolated runs | Both 160/160 commits, errors 0; final p95 0.18 ms, integrity ok FK 0 | 0,0 | PASS |
| R14-022 | `git diff --cached --check` | Clean whitespace gate for product/test commit | 0 | PASS |
| R14-023 | Current live VPS/config, actual physical browser, managed CI fixed-path smoke, third-party delivery/recovery | No verified owner-approved deployment access; fixed-path script deliberately not run here | — | NOT RUN |

## Exact invocation context

All test commands below were run from the local repo root; environment intentionally excludes deployment config. Redirection into `/tmp/yh14-*.log` captures first-run failure and final evidence. Sanitized excerpts below retained in this durable report.

```sh
git status --short --branch
git ls-remote --symref origin HEAD
git switch -c codex/qa-task-14-database-persistence-20261129
env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx --test server/task14-database.test.ts
env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx --test --test-name-pattern='separate-process lock' server/task14-database.test.ts
env -i PATH="$PATH" LANG=C.UTF-8 npm run lint
env -i PATH="$PATH" LANG=C.UTF-8 npm test
env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx --test server/task14-database.test.ts server/demo.test.ts server/qa04-regressions.test.ts server/relational.test.ts
env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx scripts/task14-ecosystem-smoke.mjs
for qa_gate in test:built test:browser test:responsive test:ipad test:hero test:providers test:services test:header test:isolation; do
  env -i PATH="$PATH" LANG=C.UTF-8 HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium BROWSER_DISABLE_HMR=true npm run "$qa_gate"
done
env -i PATH="$PATH" LANG=C.UTF-8 npm run test:release-load
git diff --cached --check
```

The smoke harness itself calls CLI/API subcommands with explicit private environment: `scripts/demo.ts seed --init --seed task14-complete-ecosystem`, `seed --batch <private batch>` (replay returns false), `validate --batch <private batch>`, `scripts/database.ts migrate` (repeat and future version fixture), `scripts/database.ts check`, `npm run build` (twice), `server/dev.ts` (separate processes), `scripts/worker.ts --once` (twice), `scripts/backup.ts` / `verify` / `restore` into a separate target. Successful subprocess commands exit 0, the intentional future-version migration and corrupt archive verification exit 1 and are checked for unchanged source/snapshot. No secrets/identifiers from these runs are printed in report. Dependencies already installed via pinned lockfile on accepted baseline; no new `npm ci`, dependency audit or browser CDNs downloaded in Task14. Prior Task13 documented missing browsers and installation HTTP 403.

## Intermediate failure preservation (before instrumentation adaptation)

First product lock failure is in [concurrency report](CONCURRENCY_REPORT.md). Intermediate full-suite failure after split writer (286 tests, 282 pass, 4 fail) retained:

```text
FAIL failed imports roll back SQL and owned image, detect manifest tampering and reject overwriting another image
  expected injected service failure; obsolete hook did not inject into actual writer.
FAIL QA04: media deletion must not unlink a live file when its SQL transaction rolls back
  expected false, actual true (commit injection not reached).
FAIL QA04: committed media deletion survives interrupted queue cleanup and safely retries
  missing expected rejection (commit injection not reached).
FAIL a property edit writes one business row plus scoped moderation metadata/audit; no-op and reads remain write-free
  expected 3 changed statements, observed 0 through obsolete client tracer.
```

The corrected seam re-exercised the real statements and original assertions; these were test harness integration failures, not four newly confirmed product defects. No code paths to skip assertions were introduced. Final targeted and full suite both succeeded. Original tested behavior retained and new lock test remains strict.

## Final sanitized evidence

```text
tests 287 / pass 287 / fail 0 / skipped 0 / cancelled 0
TASK14 simultaneous registration — PASS
TASK14 concurrent capacity reduction/confirmation and integer AMD — PASS
TASK14 process termination and reopen — PASS
TASK14 separate-process lock / fresh transaction — PASS
isolated lock timeout 5020 ms; integrity and atomic rollback confirmed; fresh write committed
seed trackedRecords=4285; physicalInventory=240; replayImported=false; validated=true
repeated migration runs=2; unchangedFingerprint=true; newerSchemaRejectExit=1; newerSchemaUnchanged=true
source/recovery versions=[1,2,3]; schemaReady=true; indexes=90
integrity_check=ok; foreign_key_check=0; provider logical orphan counts all 0
backup tables=83; rows=8789; assets=1; extraFiles=1; archiveBytes=2727583
verifiedChecksum=true; sourceRestoreFingerprintEqual=true; corruptedVerificationExit=1
restored login, profile Unicode, favorite, five business records, media checksum: true
PASS built production-mode HTML and 12 asset responses; runtime identity and no staging banner leakage
browserType.launch: Chromium executable not found; WebKit executable absent
writeContention attempted=160; committed=160; errors=0; integrity=ok; foreignKeyViolations=0
```

No screenshot fabricated: actual browser launch failed. All reports separate native/HTTP/DB, simulated, code-inspected, and unverified outcomes. Acceptance requires subsequent browser and owner-approved operations verification, not a production-ready claim.
