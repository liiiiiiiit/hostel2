# Reliability and fault injection

Scope: isolated native suite, real SQLite/loopback HTTP; explicitly distinguish simulated environment faults. No real notifications or production interruption.

| Scenario | Evidence / status |
|---|---|
| Real lock contention and process kill | Existing Task 14 independent lock-holder executed locally: bounded 5,042 ms timeout (5,040 ms after dependency refresh), terminated transaction rolls back, fresh write succeeds; Task 12 reproduced 160/160 separate-process increments. |
| Database unavailable | New QA23 injected `openTransaction` failure returns 503 minimal unavailable health, restored transaction method returns 200 and committed SQL record unchanged. PASS. This simulates failure, not unplugged production storage. |
| Slow/interrupted requests | QA23 real socket aborted after sending partial upload, no committed media. Bounded loopback request timeout in benchmark. Task 22 translator client deadline and simulated provider timeout/error native coverage. No real external outage. |
| Storage unavailable | QA23 ENOTDIR path injected in isolated temp tree; API 500 generic message no path exposure, zero media records, valid retry succeeds. Real disk-full/ENOSPC NOT RUN; no host disk filling. |
| Media growth | Actual synthetic input 3,994 B, optimized WebP 504 B, one stored file and SQL bytes agree; retrievable. Solid-color image not representative of photos. |
| Interrupted cleanup and backup | Existing QA04 committed deletion queue retry, persistence tests verified restore, missing/corrupt media/size budget, stale migration guard and atomic rollback. No power-off or OS-level outage. |
| Duplicate submissions | Real booking/application concurrent same-request retry, one committed each per dataset, worker concurrent startup/exit and reopened SQL integrity; existing native race/idempotency tests. |
| Restart/deployment | [Current revision managed persistence CI](https://github.com/liiiiiiiit/hostel2/actions/runs/46908430718) and [isolated staging CI](https://github.com/liiiiiiiit/hostel2/actions/runs/46908430700) PASS. Local server starts from seeded DB, exits and opens fresh Database client. Not a live VPS restart. |

Fault checks do not establish exactly-once external delivery, real disk-full behavior, production SLO or complete network recovery. Full process outage/soak, OS-level ENOSPC, real TLS/cert failures, interrupted systemd upgrade on VPS and physical browser remain unverified. No changes to transactional semantics or SQLite/libSQL.

## Dependency gate

Initial [current-revision release CI](https://github.com/liiiiiiiit/hostel2/actions/runs/46907957477) failed `npm audit --audit-level=moderate`: one critical `cross-spawn` and one high `ws` advisory. No exploit or reproduction attempted. Standard `npm audit fix --package-lock-only --ignore-scripts` (no `--force`, no major direct dependency change) updated `cross-spawn` 7.0.6 → 7.1.2 and `ws` 8.22.0 → 8.23.1. Local lock audit returned 0 vulnerabilities; fresh `npm ci` installed both updated versions. Security gate remains enabled and [independent CI passed](https://github.com/liiiiiiiit/hostel2/actions/runs/46908430778). Final-lock local `npm run lint`, 327/327 tests (0 fail/skip), build and manifest pass. 3 new tests: 205-rental bounded lookups, temporary DB failure/recovery, socket interruption and unavailable storage. Local initial test failure was traced to inherited Node proxy configuration; reran local-only test command with `NODE_USE_ENV_PROXY=0`, all pass. No production networking changes.

## CI acceptance ledger (tested revision 7a55da8ed86c70b2b8a1cf0a62993920c727c381)

| Workflow | Actual result |
|---|---|
| [Release readiness measurements](https://github.com/liiiiiiiit/hostel2/actions/runs/46908430778) | PASS audit zero, build, 160/160 writes, bounded loads both datasets, real production-mode Chromium navigation and metadata. |
| [Persistence and recovery](https://github.com/liiiiiiiit/hostel2/actions/runs/46908430718) | PASS 17 tests; WAL-safe relocation, missing-source backup refusal, startup/migration blocked without current backup, offline migration, persistent credentials/session/media after npm install/rebuild/restart, encrypted separate-target restore and DB health. |
| [Staging isolation](https://github.com/liiiiiiiit/hostel2/actions/runs/46908430700) | PASS 10 isolation + 327 native checks, 12 built assets, actual isolated staging HTTPS/Basic Auth Nginx and blocked external delivery, synthetic ecosystem persists after rebuild/restart/recovery, safe worker and separate encrypted restore. 37 administrative menus / 25 registries exercised; provider dashboard workflows passed. |
| [Browser and responsive audit](https://github.com/liiiiiiiit/hostel2/actions/runs/46908430870) | PASS 7/7 jobs, native 327, 3,324 Chromium responsive states, 80 Chromium + 80 Firefox focused translator, 200 iPad WebKit layouts and 40 date/search flows. |

All ten jobs passed on the tested code. Docs-only evidence update does not modify product code or dependency lock. CI staging is not owner VPS staging. No formal production approval.
