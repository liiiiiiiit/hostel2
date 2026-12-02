# Execution ledger

Tested code `c4fa2071df6b30c2444485ffac07dca36209f782`, tree `71281e509652e19a7e536cd539e867e86bbebb99`. Subsequent reports-only commit does not alter code. Local Node 24.22.3/npm 11.19.1; CI Node 24. Explicit testing paths, no real service credentials. Local shell test command set `NODE_USE_ENV_PROXY=0` for loopback-only environment incompatibility; no real network policy change.

| Command / actual evidence | Result |
|---|---|
| `node --import tsx scripts/task14-ecosystem-smoke.mjs --qa24` initial expanded recipe | PASS first large seed and five pending journeys + recovery, [raw](evidence/initial-large-seed-recovery.json) |
| Extended run | FAIL expected existing review-date rule, HTTP 200 success=false; no business change to bypass. Corrected test expectations and eligible historical moderation. |
| `npm run --silent test:qa24-ecosystem` | PASS 40,760ms local, 34,586ms independent CI, [raw](evidence/ci-ecosystem.json) |
| Focused `node --import tsx --test --test-name-pattern='QA24' src/components/startup.test.ts` | First 0/2 (guest fallback and RU skip label), after fix 2/2 (0.752s) |
| `npm run lint` | PASS both TS projects |
| `NODE_USE_ENV_PROXY=0 npm test` | PASS 329/329, fail/skip/cancel/todo 0, 41,409.502ms |
| `npm run test:isolation` | PASS 10/10, 1,100.175ms; overlaps native suite not double counted |
| `npm audit --audit-level=moderate` | PASS zero vulnerabilities |
| `npm run build`, `npm run test:built`, `npm run release:assets` | PASS Vite 570ms build (bundle warning), 12 built asset responses, manifest 567901 JS B |
| `db:migrate`, `db:check`, `backup`, `backup verify`, `restore`, `worker:once`, `demo:seed`, `demo:validate` | Actual isolated CLI invocations through large harness, repeat migrations, separate restore, worker twice, expected unsupported future schema/corrupted backup refusal |
| `release:check` read-only isolated testing identity | Exit 2, deliberate expected refusal, [raw](evidence/local-preflight-expected-refusal.json). Actual production flags not asserted. |
| `test:browser`, `test:providers`, `test:services`, `test:header`, `test:hero`, `test:responsive`, `test:ipad`, focused Firefox | CI actual browser jobs; results below. No claim of local Chrome launch. |
| `test:release-load`, `test:qa23-load`, `release:assets` | CI release workflow, bounded script on fresh fixtures, not live stress. |
| `demo:generate/status/cleanup` | Existing demo UI and tests run through staging CI, not manually invoked on deployed DB. Native materialization/cleanup tests. |
| `db:status`, `db:rollback`, operational start/worker daemon, clean/dev/preview | Not indiscriminately run as shell commands; schema/migration rollback covered on fixtures; no live rollback/user record deletion. `server/dev.ts` and worker subprocess actually run in isolated harnesses. |

## GitHub Actions — exact code revision

| Workflow | Job results |
|---|---|
| [Staging isolation](https://github.com/liiiiiiiit/hostel2/actions/runs/46920074652) | 2/2 PASS; 10 isolation, 329 native (73,712.523ms), full-size 34,586ms, default-size HTTPS/browser, final separate recovery |
| [Persistence and recovery](https://github.com/liiiiiiiit/hostel2/actions/runs/46920074546) | PASS 17/17 (5,224.660ms) and managed persistence smoke |
| [Release readiness measurements](https://github.com/liiiiiiiit/hostel2/actions/runs/46920074522) | PASS npm audit zero, 160/160 counter writes, 440 additional reads, 0 errors (large dataset threshold stop), actual production-mode Chromium |
| [Browser and responsive audit](https://github.com/liiiiiiiit/hostel2/actions/runs/46920074553) | 7/7 PASS; native 329/329 (72,071.914ms); 3,324 responsive states, 80+80 translator engine states, localized storage failure and skip link in four languages, 200 WebKit layouts and 40 date/search flows; provider/service/header/hero/browser workflows PASS |

All four workflows, **11/11 jobs** passed. [Observed log spans and test counts](evidence/ci-job-log-durations.json): isolated staging 388s, full-size 46s, persistence 38s, release 58s, Chromium 323s, WebKit 333s, Firefox 46s, responsive en/ru/fa/hy 243/265/276/278s. These are log first-to-last wall-time observations, not queue durations. Native/CI repeated counts overlap; not summed as unique tests. Prior evidence in Tasks13–23 remains linked, not used to invent a current run.
