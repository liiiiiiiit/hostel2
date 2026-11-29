# TASK 14 — Transactions, concurrency and SQLite lock recovery

Tested code `e07a360dadd2bfd41989fe64727f6417ce1f4c9d`. All probes are ordinary business actions or database-engine tests on newly created disposable local SQLite files in a private root. No public endpoint requests, destructive production operations, or live credentials. Core regression result **287/287**; identified high-severity local write recovery issue corrected.

## Verified defect T14-D01 — writer remains unusable after contention

**Severity: High** (availability and persistence risk across booking, property, recruitment, services, moderation, finance and worker mutations). Not an observed production incident or evidence of lost live records.

Preconditions: local WAL SQLite, two independent OS processes. One owns a transaction with two test-only settings rows; the contender is an initialized `Database` instance on the same private file. The second process holds the write lock longer than the existing 5-second busy timeout.

Steps and outcome:

1. Execute a normal `Database.sqlTransaction` write in the contender while the lock is held. Expected bounded rejection; actual rejection after approximately 5 seconds.
2. Terminate only the dedicated temporary lock-holding child and confirm its uncommitted rows are absent, SQLite integrity ok, FK 0. Expected and actual match.
3. Start a fresh transaction from the surviving contender instance. Expected fresh successful write; actual first focused run failed with `SQLITE_BUSY: cannot commit transaction - SQL statements in progress`. Reproduced independently: first timeout 5018 ms, confirmed integrity/rollback, then the same commit failure. The regression test was left with its original expectation.

Original defect evidence (sanitized, first-run exit 1 and recheck exit 1):

```text
tests 3 / pass 2 / fail 1
TASK14: separate-process lock times out without partial writes, then a fresh transaction succeeds — FAIL
isolated lock timeout measured 5018 ms
lock holder terminated; integrity and atomic rollback confirmed before fresh write
LibsqlError: SQLITE_BUSY: cannot commit transaction - SQL statements in progress
```

Inspection of the installed libSQL local client's transaction acquisition/release and `Database` implementation shows that failed local BEGIN returns a connection to the shared pool. Observed behavior is consistent with a connection left in an unusable statement state after the timed-out lock; the initial rejection/rollback does not itself restore that connection. The same instance reproduced the failure, and isolating/discarding the failed writer made the next write succeed. We did not modify the driver or assert a deeper internal cause not verified by source/behavior.

### Corrective change and regression

`server/database.ts` now uses the existing serialized write queue with a dedicated, single-connection local file-backed writer. It sets and checks foreign keys on that writer and sets the 5-second local timeout per driver connection; active readers remain on the regular client. On `SQLITE_BUSY`/`SQLITE_LOCKED` or a failed writer rollback the failed writer is discarded; the next independent request opens a fresh writer. The original failed operation is reported to its caller and is **not automatically replayed**. Normal transaction commit, rollback, and close remain explicit, and app shutdown closes writer and reader. Remote libSQL and in-memory configuration paths retain the original single-client behavior. No new DB, schema, framework, retry of side effects, or business rule.

The first post-fix three-case regression passed. The initial full suite then exposed four **test instrumentation regressions** (see execution ledger): older hooks instrumented the regular client's `transaction`, so they no longer reached the real file-backed writer. Introduced `Database.openTransaction` as the actual runtime acquisition seam and redirected only those existing hooks. No assertion, expected failure, injection, SQL mutation count, or test case was removed/weakened. Focused cross-module rerun 34/34; final native 287/287. The final new lock test also retains an active reader during writer replacement and confirms FK enforcement on the recovered writer.

Final evidence:

```text
TASK14: separate-process lock times out without partial writes, then a fresh transaction succeeds — PASS
isolated lock timeout measured 5020 ms
lock holder terminated; integrity and atomic rollback confirmed before fresh write
fresh write committed
```

## Concurrency test matrix

| ID | Scenario and actual execution | Expected | Actual | Status |
| --- | --- | --- | --- | --- |
| D14-C01 | `task14-database.test.ts`: simultaneous identical-email registration over two Express servers, distinct DB instances | At most one account and credential; independent login possible | Exactly one user/credential; login and integrity pass | PASS |
| D14-C02 | `api.test.ts`: simultaneous reservation confirmations / last private room across two API/DB instances | Confirm no more than capacity | Only one eligible last-room confirmation, no overbooking | PASS |
| D14-C03 | New capacity reduction vs confirmation across two APIs | At most one conflicting action succeeds; confirmed qty <= capacity | Exactly one success, SQL state internally consistent; FK 0 | PASS |
| D14-C04 | `api.test.ts`: two independent API instances redeem one-use coupon | Single redeem, count consistent | Existing assertion passed | PASS |
| D14-C05 | `api.test.ts`: last tour spot and duplicate same application request across two API instances | One seat; one application row with stable receipt | Existing assertions passed | PASS |
| D14-C06 | `api.test.ts`, rental-owner, service-provider, recruitment suites: competing versioned property/listing/owner edits | Stale write fails, valid write preserved | Existing transactional/versioned assertions passed | PASS |
| D14-C07 | `moderation.test.ts`: competing same-revision moderation via two DB clients, injected audit failure | One valid decision, stale rejected, no partial bulk state | Existing actual DB `Promise.allSettled` and rollback assertions passed | PASS |
| D14-C08 | `notifications.test.ts`: independent workers claim leased outbox item | One claim, no false completion on interrupted final attempt | Existing assertions passed | PASS |
| D14-C09 | Full ecosystem smoke: actual worker subprocess and web update concurrently, second worker restart | Both complete safely, no data lost | Worker invocations=2, concurrent web operation true; persistence check PASS | PASS |
| D14-C10 | New actual process termination during DB transaction, reopen | Both uncommitted test rows rolled back; fresh write possible | SIGKILL of dedicated child, 0 partial rows, integrity ok, FK 0, successful fresh committed write | PASS |
| D14-C11 | New bounded SQLite lock timeout then subsequent independent write, retained active reader | Bounded rejection without partial write; no replay; fresh transaction commits and reader remains usable | 5020 ms, no partials, successful next write and reader, FK still enabled | PASS after T14-D01 fix |
| D14-C12 | New finance case: fractional amount vs integer AMD idempotent retry | Reject fractional; one exact integer ledger amount | HTTP 400 for fractional, two identical retries, one persisted 12501 integer AMD | PASS |
| D14-C13 | Actual remote libSQL network failure/disconnect, production process contention/traffic | Safe replay/timeout/availability verified with approved separate target | No verified remote endpoint or operator deployment scope | NOT RUN |

All independent-server operations use application-controlled API and database transactions; native tests are not physical browser UI verification. Internal database writes remain serialized per file key, cross-process correctness depends on SQLite transactions. The application does not promise transparent replay of a business transaction after uncertainty; retry is intentional at the caller and existing idempotency APIs must protect duplicate submissions.

## Isolated benchmark (after fix)

Command `env -i PATH="$PATH" LANG=C.UTF-8 npm run test:release-load`. Actual final isolated run used 5001 synthetic users, 100 hostels and 200 room types. Four independent processes attempted 40 counter updates each using the real Database class.

| Metric | Task 13 isolated baseline | Task 14 final isolated run |
| --- | ---: | ---: |
| Writes committed / attempted | 160 / 160 | 160 / 160 |
| Startup/write errors | 0 | 0 |
| Write p95 (ms) | 0.15 | 0.18 |
| Four-process elapsed (ms) | 796.83 | 962.16 |
| SEO projection p95 (ms) | 75.53 | 71.37 |
| Admin shell p95 (ms) | 11.67 | 10.28 |
| Paginated records p95 (ms) | 8.20 | 9.67 |
| Contains search p95 (ms) | 10.92 | 11.83 |
| integrity_check / FK violations | ok / 0 | ok / 0 |

Earlier intermediate load run alongside full native regression also committed 160/160, errors=0 (p95 0.91 ms; elapsed 2042.51 ms). It is deliberately retained as an observation, not compared as equivalent isolated timing. Final single run does not establish a meaningful statistical regression or production capacity. Counter contention is not booking throughput. Reassess with production-like disk/CPU and approved representative dataset before release.
