# QA Task 01 — Baseline and isolation gate

Date: 2026-11-29 (Asia/Yerevan). Status: **PARTIAL — browser and operational acceptance gates BLOCKED**.

## Scope and provenance

- Repository: `liiiiiiiit/hostel2`. GitHub repository metadata and `git ls-remote --symref ... HEAD` independently identified the default branch as `codex/12-production-readiness`.
- Base commit: `a205c455a7df2f2fa33b211716698629ce63f689`.
- QA branch: `codex/qa-task-01-baseline-20261129`, created from that exact base in a new clean clone.
- Tested QA code commit: `84443c8d9c4fe9d1321541f01a4a8b2d7b58c134`. The report commit contains documentation only beyond that code commit. Baseline results explicitly identified below belong to the base commit; subsequent gates were repeated on the QA code.
- No change of default branch, merge, live deployment, live probing, VPS login, or access to production/staging databases or media. No owner authorization to modify staging was given.
- Node 24.22.3, npm 11.19.1, Linux, nine logical CPUs reported by the benchmark. Dependencies installed using the committed lockfile; no dependency changes. Shell test commands use a clean environment (`env -i`, PATH and LANG only, plus explicitly identified fixture settings). There was no deployment `.env` file in the clean clone. Browser processes were constrained to loopback, with outbound credentials absent and notification delivery explicitly disabled. Database checks and benchmark used newly created local temporary SQLite targets, never copied production data.

## Existing implementation inventory

The following documentation and code references are historical/in-scope artifacts, not independent proof that each feature works on the current VPS. The native suite was independently executed below; browser coverage was not independently executed past launch in this environment.

| Prior task | Principal evidence and inspected inventory | Current native suite references |
| --- | --- | --- |
| 01 staging | `STAGING_VERIFICATION.md`, `server/environment.ts`, `server/session-config.ts`, `ops/staging/`, staging CI workflow | `server/environment.test.ts`, `server/session-config.test.ts` |
| 02 persistence | `PERSISTENCE_VERIFICATION.md`, `server/database.ts`, `server/relational-migration.ts`, `ops/persistence/` | `server/persistence.test.ts`, `server/backups.test.ts`, `server/migrations.test.ts`, `server/relational.test.ts` |
| 03 demo | `DEMO_DATA_VERIFICATION.md`, demo CLI | `server/demo.test.ts` |
| 04 full platform | `QA04_TEST_RESULTS.md`, `server/api.ts`, `src/views/` inventory | `server/api.test.ts`, `server/domain.test.ts`, `server/qa04-regressions.test.ts` |
| 05 roles | `RBAC_TEST_RESULTS.md`, existing authorization architecture | `server/authorization.test.ts` |
| 06 job seekers | `JOB_SEEKER_TEST_RESULTS.md`, `JobSeekerView.tsx` | `server/job-seekers.test.ts` |
| 07 employer/recruitment | `EMPLOYER_RECRUITMENT_TEST_RESULTS.md`, `server/recruitment-storage.ts`, `RecruitmentView.tsx` | `server/recruitment.test.ts`, `server/provider-migration.test.ts` |
| 08 moderation | `CONTENT_MODERATION_TEST_RESULTS.md`, `server/moderation-storage.ts` | `server/moderation.test.ts` |
| 09 rental owners | `RENTAL_OWNER_ARCHITECTURE.md`, `server/rental-owner-storage.ts`, `RentalOwnerView.tsx` | `server/rental-owners.test.ts` |
| 10 service providers | `SERVICE_PROVIDER_TEST_RESULTS.md`, `server/service-provider-storage.ts`, `ServiceProviderView.tsx` | `server/service-providers.test.ts`, `server/services.test.ts` |
| 11 central admin | `CENTRAL_ADMIN_TEST_RESULTS.md`, `server/central-admin-storage.ts`, `AdminPanelView.tsx` | `server/central-admin.test.ts` |
| 12 release | `RELEASE_NOTES.md`, `RELEASE_PERFORMANCE.md`, `RELEASE_READINESS_REPORT_FA.md`, `server/release-storage.ts`, release CI workflow | `server/release-readiness.test.ts` |

The existing stack remains unchanged. Schema check independently established migrations 1, 2, 3 and all reported supplemental readiness flags; it does not certify migration of any real VPS database or historical rows.

## Executed gate

For the following records, preconditions are the clean clone and installed lockfile dependencies described above. Steps are the stated npm command (with environment settings documented below); exit code is the process result. `BLOCKED` denotes an environmental failure before the intended assertions could complete.

| Case | Command / step | Expected | Observed | Status / exit |
| --- | --- | --- | --- | --- |
| QA01-001 | `npm ci --include=dev --no-audit --no-fund` | Locked dependencies installed | 233 packages installed | PASS / 0 |
| QA01-002 | `npm run lint` (base and QA code) | Both TypeScript projects compile | Both passed twice | PASS / 0, 0 |
| QA01-003 | `npm test` (base and QA code) | No failing/skipped native tests | Base 282/282; QA 283/283, 0 failed, 0 skipped | PASS / 0, 0 |
| QA01-004 | `npm run build` (base and QA code) | Production bundle generated | Both builds succeeded; existing >500 kB chunk warning | PASS / 0, 0 |
| QA01-005 | `npm run test:built` (base and QA code) | Local production-mode HTML/assets available | HTML and 12 asset responses, runtime identity/banner assertions passed twice | PASS / 0, 0 |
| QA01-006 | `npm run test:browser` (base) | Business browser workflows execute | Chromium launcher exited 127: actual browser binary absent | BLOCKED / 1 |
| QA01-007 | `npm run test:responsive` (base) | Responsive assertions execute | Build succeeded; Chromium launch failed | BLOCKED / 1 |
| QA01-008 | `npm run test:ipad` (base) | iPad WebKit assertions execute | Build succeeded; WebKit executable absent | BLOCKED / 1 |
| QA01-009 | `npm run test:hero` (base) | Four-language hero assertions execute | Build succeeded; Chromium launch failed | BLOCKED / 1 |
| QA01-010 | `npm run db:migrate`, `npm run db:check` (base) | Fresh isolated DB ready and consistent | Versions 1–3; schemaReady=true; all readiness flags true; missing tables/indexes empty; 90 indexes; FK violations 0; integrity `ok` | PASS / 0, 0 |
| QA01-011 | `npm audit --audit-level=moderate` | Dependency advisory report succeeds | Tool reported `found 0 vulnerabilities` | PASS / 0 |
| QA01-012 | `npm run test:release-load` (base) | Isolated workload runs and all 160 writes commit | 160/160; errors 0; integrity `ok`; FK violations 0 | PASS / 0 |
| QA01-013 | `npm run release:assets` (base) | Initial static asset graph measured | JS 565207 bytes; gzip JS 179611 bytes; CSS 105933 bytes; 4 initial files | PASS / 0 |
| QA01-014 | `node node_modules/playwright-core/cli.js install chromium webkit` | Browser executables available | CDN returns HTTP 403; installation failed | BLOCKED / 1 |
| QA01-015 | Native QA deployment-protection regression, included in QA01-003 | QA branch runtime must not initialize on hosted previews; config disables this branch | Regression passed | PASS / 0 |

All commands listed in the required regression gate are present in package.json. Browser cases require re-execution in an authorized browser-equipped local or CI environment. An earlier task's CI pass is historical evidence, not a substitute for the current gate.

### Exact command context

Repository setup (all successful, exit 0):

```sh
git ls-remote --symref https://github.com/liiiiiiiit/hostel2.git HEAD
git clone --branch codex/12-production-readiness --single-branch https://github.com/liiiiiiiit/hostel2.git hostel2
# inside hostel2
git switch -c codex/qa-task-01-baseline-20261129
npm ci --include=dev --no-audit --no-fund
```

Native, build and measurement invocations (`npm run lint`, `npm test`, `npm run build` were repeated after the guard change):

```sh
env -i PATH="$PATH" LANG=C.UTF-8 npm run lint
env -i PATH="$PATH" LANG=C.UTF-8 npm test
env -i PATH="$PATH" LANG=C.UTF-8 npm run build
env -i PATH="$PATH" LANG=C.UTF-8 HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled npm run test:built
env -i PATH="$PATH" LANG=C.UTF-8 HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium BROWSER_DISABLE_HMR=true npm run test:browser
env -i PATH="$PATH" LANG=C.UTF-8 HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium npm run test:responsive
env -i PATH="$PATH" LANG=C.UTF-8 HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium npm run test:ipad
env -i PATH="$PATH" LANG=C.UTF-8 HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium npm run test:hero
node node_modules/playwright-core/cli.js install chromium webkit
qa_db_dir=$(mktemp -d /tmp/yhqa-db-XXXXXXXX)
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$qa_db_dir/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$qa_db_dir/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:migrate
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$qa_db_dir/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$qa_db_dir/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:check
env -i PATH="$PATH" LANG=C.UTF-8 npm run test:release-load
env -i PATH="$PATH" LANG=C.UTF-8 npm run release:assets
npm audit --audit-level=moderate
git diff --check
```

### Sanitized execution evidence

```text
Base: tests 282 / pass 282 / fail 0 / skipped 0
QA code: tests 283 / pass 283 / fail 0 / skipped 0
PASS built production-mode HTML and 12 asset responses; runtime identity and no staging banner leakage
schemaReady=true; releaseReadiness=true; centralAdmin=true; serviceProviders=true;
rentalOwners=true; moderation=true; recruitment=true; jobSeekers=true;
authorization=true; mediaCleanup=true; foreignKeyViolations=0; integrity_check=ok
Chromium: /usr/lib/chromium/chromium: not found
WebKit installed: false
Browser download: HTTP 403, Site Unavailable
found 0 vulnerabilities
```

No browser screenshots produced; failing launch supplied no meaningful UI evidence. No raw tokens, credentials, or screenshots containing private data are included.

## Performance observation (base commit)

Actual loopback measurements on 5001 synthetic users, 100 synthetic hostels, 200 room types, one warm-up excluded per metric. They do not establish production capacity or response times.

| Metric | Samples | p50 ms | p95 ms |
| --- | ---: | ---: | ---: |
| SEO projection | 5 | 55.01 | 68.03 |
| Admin shell | 12 | 3.21 | 4.70 |
| Paginated account records | 12 | 7.98 | 11.05 |
| Contains search | 12 | 9.62 | 19.99 |

Four child processes committed all 160 attempted counter updates (0 errors, p95 0.20 ms, elapsed 850.58 ms); this is a contention measurement, not booking throughput. The existing `users_admin_recent` index was used. RSS at end: 330727424 bytes. Fresh database integrity remained `ok`.

## Findings and corrections

| ID | Severity | Evidence / root cause | Correction / status |
| --- | --- | --- | --- |
| QA01-F01 | High operational risk | Existing preview deployment exclusions named previous feature branches only. A new QA branch needs an explicit exclusion to prevent unintended automatic hosting; prior staging report documents a hosting integration. | Added explicit exclusion to `vercel.json`, QA branch prefix runtime guard in `server/environment.ts`, and a regression in `server/environment.test.ts`. PASS in the 283-test rerun. Existing application/VPS identity paths remain unchanged; external hosting setup itself not inspected. |
| QA01-F02 | Medium operational blocker | Missing browser binaries and HTTP 403 during installation; failures happen before browser assertions. | No application defect demonstrated. Install supported Chromium/WebKit on a disposable runner and re-run QA01-006–009. BLOCKED. |
| QA01-F03 | Medium performance risk | Existing build warning: main chunk 555.23 kB minified; initial static JS 565207 bytes. | Documented existing budget warning; no confirmed user-facing latency regression, and no speculative restructuring. Investigate with browser measurements subsequently. |
| QA01-F04 | High process risk (static observation) | Several browser harnesses inherit environment variables; server loads dotenv configuration. A deployment checkout is not an acceptable test fixture. | Clean clone and scrubbed test environment used here. Review/test stronger fixture isolation in a dedicated follow-up; do not execute these suites in a deployment checkout. |

No new functional application defect was independently reproduced in the executed gate; no speculative business changes were made. Dependency audit is advisory metadata, not a security certification. Source review is defensive and is not proof of a complete application security assessment.

## Remaining acceptance gates / follow-up program

| Scope | Current classification | Required follow-up |
| --- | --- | --- |
| Actual staging runtime identity, database/media/session/notification separation and VPS operations | NOT RUN (owner approval and access absent) | Verify deployment configuration and independent storage, accounts, sessions and notification suppression; obtain owner authorization for any staging mutations. |
| Booking, rentals, jobs, tours, services, reviews and admin | Native automated coverage passed; browser E2E BLOCKED | Detailed per-module QA with fresh isolated data and concrete workflows; browser gate first. |
| Four languages, screen sizes, physical iPad Safari, accessibility | Native localization coverage passed; browser/physical acceptance BLOCKED | Re-run responsive, iPad and hero checks; physical device and manual accessibility review. |
| Backup/recovery | Native tests passed; real operator recovery NOT RUN | Verify encrypted recovery into separate empty local target; deployment backup acceptance remains owner-gated. |
| External providers | Mocked/disabled or unavailable | Authorized separate integration verification; never send synthetic records or notifications to real customers. |
| Defensive security review, production readiness | PARTIAL | Review authentication/authorization and data-handling controls, dependencies/configuration; verify operational controls and owner release gates. No public probing. |

Next QA task must build on the accepted QA branch/commit, preserve existing tests and architecture, and use its own `docs/qa/task-NN/` report. Obtain owner approval before staging/deployment activity. This baseline is not production release approval.
