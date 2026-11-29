# Baseline execution — Task 13

Date: 2026-11-29 (Asia/Yerevan). **Independent native baseline PASS; browser gates BLOCKED; two functional/locale findings reproduced by isolated static rendering.**

## Tested source and environment

- GitHub default `codex/12-production-readiness`, exact SHA `a205c455a7df2f2fa33b211716698629ce63f689`, verified via repository metadata and remote HEAD.
- Audited source (includes earlier accepted QA guard): `f26fe521366d5db63de3ee51a9dfec8972ec6a7d`. Branch `codex/qa-task-13-architecture-audit-20261129`. The resulting documentation commit is source-equivalent for application/tests/configuration; current commit hash is available in Git history. No test or product source changed in Task 13.
- Linux, Node 24.22.3, npm 11.19.1, 9 logical CPUs in benchmark. Prior QA clone clean, pinned lockfile dependencies freshly installed. No `.env` or real credentials imported. Native and browser test subprocesses used scrubbed environment; browser processes loopback, notification delivery disabled. DB CLI used newly created temporary directory, local media, APP_ENV=testing and demo off. Test suite owns disposable fixtures; external providers are mocked or disabled as stated by the test sources.
- No requests to production or real staging, no deployment, no merge, no data copies or actual VPS/worker/firewall operations. No screenshots of private data. No browser tests modified to turn a failure into pass.

## Execution results (first-run evidence preserved)

Precondition for all package gates: verified local repo and freshly installed dependencies. Expected results are actual full command exit 0 and all intended assertions completing, except baseline negative findings whose expected UX is described separately.

| Case ID | Command | Actual | Status | Exit |
| --- | --- | --- | --- | ---: |
| T13-001 | npm ci --include=dev --no-audit --no-fund | 233 packages; existing lifecycle-script notices, no lockfile change | PASS | 0 |
| T13-002 | npm run lint | Both frontend and API TypeScript projects passed | PASS | 0 |
| T13-003 | npm test | 283 tests, 283 pass, 0 fail, 0 skipped/cancelled/todo, 39356.781986 ms | PASS | 0 |
| T13-004 | npm run build | Vite build successful, existing main-chunk warning 555.23 kB (176.63 kB gzip) | PASS | 0 |
| T13-005 | npm run test:built | HTML + 12 asset HTTP responses; runtime identity and no banner leakage | PASS | 0 |
| T13-006 | npm run test:browser | Chromium launcher cannot execute binary; browser did not start | BLOCKED | 1 |
| T13-007 | npm run test:responsive | Build succeeds; Chromium launcher cannot execute binary | BLOCKED | 1 |
| T13-008 | npm run test:ipad | Build succeeds; WebKit executable absent | BLOCKED | 1 |
| T13-009 | npm run test:hero | Build succeeds; Chromium launcher cannot execute binary | BLOCKED | 1 |
| T13-010 | npm run test:providers | Chromium launcher cannot execute binary | BLOCKED | 1 |
| T13-011 | npm run test:services | Chromium launcher cannot execute binary | BLOCKED | 1 |
| T13-012 | npm run test:header | Chromium launcher cannot execute binary | BLOCKED | 1 |
| T13-013 | npm run db:migrate | Versions 1,2,3 initialized on explicit fresh fixture | PASS | 0 |
| T13-014 | npm run db:check | All readiness flags true, FK violations 0, integrity ok, 90 explicit named indexes | PASS | 0 |
| T13-015 | npm run test:isolation | 10 passed, 0 failed/skipped | PASS | 0 |
| T13-016 | npm run test:release-load | 5001 accounts, 100 hostels, 200 room types; 160/160 isolated counter writes, zero startup/write errors | PASS | 0 |
| T13-017 | npm run release:assets | Actual build static graph: 565207 JS, 179611 gzip JS, 105933 CSS bytes; 4 files | PASS | 0 |
| T13-018 | npm audit --audit-level=moderate | `found 0 vulnerabilities` from advisory checker | PASS | 0 |
| T13-019 | Import schemas and policies for static inventory | 112 actions, 112 matching policies, no missing/extra policy | PASS | 0 |
| T13-020 | Enumerate schema metadata (read-only on isolated DB) | 81 tables, 657 columns, 77 FK constraints, 185 indexes including 95 automatic | PASS | 0 |
| T13-021 | React static render with synthetic public job/tour state | Canonical home shows both; guest account fallback shows neither | FAIL (UX expectation), diagnostic process 0 | 0 |
| T13-022 | React static render of locale skip-link | FA/EN correct language; RU/HY render English | FAIL (localization expectation), diagnostic process 0 | 0 |
| T13-023 | Additional module browser scripts, physical iPad/Safari, production-like browser release suite | Not independently attempted beyond failed common engine launch | NOT RUN | — |
| T13-024 | Real staging/VPS/authorized integrations and recovery | No owner permission for modification and no verified deployed environment | NOT RUN | — |

The browser failure is an environmental blocker, not a verified application defect. Task 01 previously attempted engine installation and received HTTP 403 from the browser CDN, already preserved in `docs/qa/task-01/REPORT.md`. No workaround using unapproved network access was used. Native diagnostics T13-021/022 deliberately report actual comparisons rather than throwing, so process exit 0 is not a feature PASS. No product code or tests were changed.

## Exact command invocations

Commands were run inside the cloned repo (`git ls-remote`, branch switch and status all returned 0):

```sh
git ls-remote --symref origin HEAD
git status --short --branch
git switch -c codex/qa-task-13-architecture-audit-20261129
npm ci --include=dev --no-audit --no-fund
env -i PATH="$PATH" LANG=C.UTF-8 npm run lint
env -i PATH="$PATH" LANG=C.UTF-8 npm test
env -i PATH="$PATH" LANG=C.UTF-8 npm run build
for qa_gate in test:built test:browser test:responsive test:ipad test:hero test:providers test:services test:header; do
  env -i PATH="$PATH" LANG=C.UTF-8 HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium BROWSER_DISABLE_HMR=true npm run "$qa_gate"
done
qa13_db_dir=$(mktemp -d /tmp/yhqa13-db-XXXXXXXX)
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$qa13_db_dir/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$qa13_db_dir/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:migrate
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$qa13_db_dir/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$qa13_db_dir/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:check
env -i PATH="$PATH" LANG=C.UTF-8 npm run test:isolation
env -i PATH="$PATH" LANG=C.UTF-8 npm run test:release-load
env -i PATH="$PATH" LANG=C.UTF-8 npm run release:assets
npm audit --audit-level=moderate
```

Output was captured per gate in scratch `/tmp/yh13-*.log`, preserving the first failure. Sanitized excerpts retained below (no session IDs, passwords or private records). The schema catalog query used `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name` and per-table `PRAGMA table_info`, `PRAGMA foreign_key_list`, `PRAGMA index_list`, `PRAGMA index_info` (no row/data selection). TypeScript AST scans used `typescript.createSourceFile` to enumerate literal `test` calls, feature action references and direct ApiStore calls. Exported schema and action policy objects were imported with `node --import tsx --input-type=module`; all read-only inventory subprocesses exited 0.

## Original excerpts

```text
ℹ tests 283
ℹ pass 283
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 39356.781986
PASS built production-mode HTML and 12 asset responses; runtime identity and no staging banner leakage
test:browser / responsive / hero / providers / services / header exit=1
browserType.launch: Target page, context or browser has been closed
/usr/bin/chromium: 153: exec: /usr/lib/chromium/chromium: not found
test:ipad exit=1
browserType.launch: Executable doesn't exist at .../ms-playwright/webkit-2370/pw_run.sh
{"migrated":true,"versions":[1,2,3]}
schemaReady=true, releaseReadiness=true, centralAdmin=true, serviceProviders=true,
rentalOwners=true, moderation=true, recruitment=true, jobSeekers=true,
authorization=true, mediaCleanup=true, missingTables=[], missingIndexes=[],
foreignKeyViolations=0, integrity_check=ok
found 0 vulnerabilities
```

No failure screenshots were created because the browsers never launched; recording actual UI images would be misleading.

## Targeted read-only React render findings

Diagnostic invocation used `env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx --input-type=module -e` to import React, `renderToStaticMarkup`, App, LanguageProvider, SavedPlacesProvider and ApiStore. It assigned only two synthetic public items to the in-process client cache. It set a synthetic `window.location` and rendered the normal `/en/` home plus the anonymous `/#/account` fallback (no DB, no HTTP request). It then rendered four localized home paths and extracted the skip-link label. This is an independent simulated rendering of actual code, not a browser interaction.

```text
{"home":{"job":true,"tour":true},"guestAccountFallback":{"job":false,"tour":false}}
fa رفتن به محتوا
en Skip to content
ru Skip to content
hy Skip to content
```

Expected: when guest route intentionally falls back to HomeView, visible catalog should be consistent with HomeView's actual populated state, and each supported locale should have its own accessible skip label. Actual: fallback omits job/tour props (thus defaults to empty), RU and HY use the English label. See F03/F04 in the defect register. The diagnostic is intentionally not implemented as a new permanently failing test during the architecture-only task.

## Isolated performance observations

| Metric | Samples | p50 (ms) | p95 (ms) |
| --- | ---: | ---: | ---: |
| SEO public projection | 5 | 52.41 | 75.53 |
| Admin shell | 12 | 3.66 | 11.67 |
| Paginated user records | 12 | 7.72 | 8.20 |
| Contains search | 12 | 9.60 | 10.92 |

Four-process counter increments: 160 attempted/committed, 0 errors; p95 0.15 ms, elapsed 796.83 ms. Integrity ok, no FK violations. Parent RSS 350568448 bytes; event loop p95 18.81 ms. This is loopback/isolation evidence only, not user WAN latency, booking throughput or VPS capacity. The main bundle exceeds the existing 500 kB warning threshold; track it separately rather than adjust the warning.

## Release boundary

All mandatory package commands were attempted. The native suite does not establish browser behavior, real third-party providers, physical device acceptance, full security or live operational readiness. Report remains PARTIAL until the blocked acceptance gates are actually run. See [coverage matrix](TEST_COVERAGE_MATRIX.md) and [defects](DEFECT_REGISTER.md).
