# TASK 25 regression and performance evidence

Verified baseline `c6a1bf7f23438166a96d0d8895dcafeb3173bab6`; code/test revision after visual review `226fccb9f8761db7fabc189355ef9a93e3134aee`, tree `174e8e8c642e7bc80bd8dc2452e34deb22631e9f`. Subsequent documentation/evidence-only commit is not a change to executable code. No dependencies or lockfile changes, schema migration, server API, session or role changes.

## Local commands (isolated test databases)

| Command | Result |
|---|---|
| `npm run lint` | PASS TypeScript (application and API) |
| `NODE_USE_ENV_PROXY=0 npm test` | PASS 331 tests, 0 failures/cancelled/skipped, 41.239 s on final code tree; previous baseline count 329, two new nav/localization regressions |
| `npm run build` | PASS Vite 8.3.5 (394 ms transform/build timing; existing >500kB warning) |
| `npm run test:built` | PASS built HTML and 12 asset responses, correct runtime identity |
| `npm run test:isolation` | PASS 10 tests, 1.260 s |
| `npm run release:assets` | PASS asset manifest, measurement below |
| `git diff --check` | PASS |

Node v24.22.3 and npm 11.19.1. Browsers in CI, because the local environment does not have real engine executables. No actual VPS credentials used. Prior tests in TASK 13–24 remain valid context but not counted as newly executed.

## Before/after performance

Both trees built locally with the same installed `node_modules` (unchanged dependency lock) in separate worktrees; `release:assets` enumerates initial manifest graph. Baseline reproduced and matches TASK 24 `evidence/ci-assets.json`. Vite emitted decimal kB for lazy chunks.

| Measurement | Baseline | TASK 25 | Delta |
|---|---:|---:|---:|
| Initial JS bytes (graph) | 567,901 | 567,988 | +87 (0.015%) |
| Initial JS gzip bytes | 180,997 | 181,034 | +37 (0.020%) |
| Initial CSS bytes | 106,744 | 106,735 | -9 |
| Initial files | 4 | 4 | 0 |
| Lazy admin JS kB | 129.95 | 150.31 | +20.36 |
| Lazy admin JS gzip kB | 36.27 | 42.27 | +6.00 |
| Additional lazy admin CSS kB | 0 | 18.60 | +18.60 (gzip 3.94) |
| Single build Vite time | 817 ms | 394 ms | not a statistical comparison |

Public initial graph size essentially stable; administra­tion feature size increases. Admin remains lazy-loaded, no new UI library. Shared summary avoids a duplicate fetch; existing 120ms central list debounce/cancellation preserved, moderation list cancellations added. No controlled before/after measured real-user page latency or maximum concurrency claim. Existing release workload and API timing are regressions, not head-to-head UI speed measurements.

Release CI ran the same bounded QA23 datasets and threshold settings as TASK 24, but on a different runner CPU (baseline Xeon 6975P-C; final Xeon Platinum 8573C, both 4 reported CPUs). Small fixture 100 concurrent simulated clients p95 1009.29 ms → 1345.58 ms, zero errors. Large 5,000-user fixture at 25 simulated clients p95 3154.90 ms → 4096.77 ms, zero errors; both stopped escalation at the 2,000 ms threshold. Do not interpret this as a measured isolated UI regression or production capacity. The 5,001-account release fixture returned admin shell p95 4.72 ms, records 13.63 ms and search 12.22 ms; 160/160 concurrent SQLite writes committed, 0 errors, integrity OK and no foreign-key violations. These are synthetic loopback measurements only. Exact final results: [QA23 load](evidence/qa23-load.json), [release load](evidence/load.json), [assets](evidence/assets.json), [production-mode browser](evidence/browser.json), artifact [15682718941](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210386/artifacts/15682718941) ZIP SHA-256 `1a4728d5d40dd0d333366a04d316fd9508db2e9aa59196d24d9bfef21d9f225b`.

## CI and security regression

| Final-code workflow | Run | Result |
|---|---|---|
| Browser & responsive audit | [47031210389](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210389) | PASS 7/7 jobs |
| Staging isolation + full ecosystem | [47031210408](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210408) | PASS 2/2 jobs |
| Persistence/recovery | [47031210392](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210392) | PASS 1/1 job |
| Release readiness | [47031210386](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210386) | PASS 1/1 job |

All 11 jobs completed successfully at code SHA `226fccb9f8761db7fabc189355ef9a93e3134aee`. [Actual job/step conclusions](evidence/ci-jobs.json) and [decoded job-log time spans](evidence/ci-log-spans.json); the connector does not provide start/end job fields, so elapsed seconds below are the first-to-last log timestamp, not queue duration.

| Job | Log span | Observed result |
|---|---:|---|
| browser / Chromium | 283 s | 331 tests, built/browser/provider/services/header/hero, 208 focused admin checks, schema readiness |
| frontend-firefox | 114 s | 208 focused admin checks + 80 translator checks |
| ipad-webkit | 324 s | 208 focused admin checks + 200 iPad form layouts and 40 date/search flows |
| responsive FA / EN / RU / HY | 282 / 235 / 269 / 267 s | 831 each, total 3,324 responsive states |
| full-sized-ecosystem | 57 s | Full synthetic target data / separate restored records |
| isolated-staging | 329 s | 331 tests, 10 isolation checks, 40 nav entries, 25 registry modules, 624 central layouts, role/privacy/moderation/provider/restart/restore |
| managed-persistence | 42 s | 17 dedicated tests, managed startup, backup and recovery |
| release-load | 46 s | dependency audit 0 reported vulnerabilities, bounded load, integrity, production-mode browser regression |

Security evidence: existing API authorization, ownership, role/session revocation, private tracking/consent, media access, confirmed export/import, moderation versioned atomic transitions and preservation passed in disposable staging. Demo only in staging and production guard regression pass. No new backend authorization surface or data fields; defensive regression does not establish the absence of every vulnerability. `npm audit` reported 0 vulnerabilities in CI. The isolated full-sized ecosystem and final backup/restore reports are retained as [ecosystem](evidence/ecosystem.json) and [final separate recovery](evidence/task24-final-recovery.json).

Existing CI commands include `npm ci`, `npm test`, `npm run lint`, `npm run build`, `npm run test:built`, `npm run test:browser`, `npm run test:providers`, `npm run test:services`, `npm run test:header`, `npm run test:hero`, `npm run test:responsive`, `npm run test:ipad`, `node --import tsx scripts/frontend-qa-browser.mjs`, `node --import tsx scripts/admin-redesign-browser.mjs` (Chromium/Firefox/WebKit), disposable `npm run db:migrate` and `npm run db:check`, `npm run test:isolation`, `node --import tsx scripts/staging-smoke.mjs`, `npm run test:qa24-ecosystem`, dedicated persistence/migration/backup test files and `node scripts/persistence-smoke.mjs`, `npm audit --audit-level=moderate`, `npm run test:release-load`, `npm run test:qa23-load`, and `node scripts/release-browser-smoke.mjs`. Exact workflow environment and limits are defined in `.github/workflows/`. No load test on production.

First revision workflow [47030184298](https://github.com/liiiiiiiit/hostel2/actions/runs/47030184298) passed actual isolated HTTPS staging, 40 admin menu entries, 25 registry modules, SQL summary counts, 624 central layouts, export/import confirmation, canonical moderation, audit/media cleanup, provider ownership/consent, roles and private tracking, rebuild/restart and encrypted separate-target restore. The only observed initial browser failure was the new focused page-size accessible name test across engines; fixed in `60c4cec1…`, focused tests then passed. Final code changed the density, sticky navigation/table and focus, not data contracts. Manual operational and accessibility limits in [KNOWN_LIMITATIONS](KNOWN_LIMITATIONS.md).
