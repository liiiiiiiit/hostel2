# Worker, scheduling and recovery

`scripts/worker.ts` initializes database and can run `--once`; persistent worker ticks every 60 seconds after first pass. `scheduledWork` loads bounded due bookings (200 per pass), expires/reminds/escalates once, deletes expired session/token/rate-limit records, queues orphaned registered assets (up to two per pass), drains committed media queue, then delivers outside booking transaction. Native tests exercise reminders/expiration, lease races, mock delivery retries, generic errors, media intent persistence, and restart. Actual separate `worker.ts --once` subprocess launched during both dataset write phases (exit 0 with delivery disabled), repeated on final-lock CI; duplicate booking and application each persisted once. Actual process kill of SQLite writer is covered by Task14 tests. Real worker SIGKILL during a provider call NOT RUN; lease timeout simulated via seeded expired/final attempts. [Final staging workflow](https://github.com/liiiiiiiit/hostel2/actions/runs/46908430700) also passed safe worker/restart and separate recovery with external delivery disabled.

| Scenario | Evidence |
|---|---|
| Lease / duplicate execution | `notifications.test.ts`: independent DB clients claim once, no stealing a live lease; expired final lease marked failed. |
| Retry/backoff / visibility | `api.test.ts`: configured mock failing delivery, retry stored, later mock successful; outbox backoff 60s × 2^attempt, cap five; configured batch 1–20, 15s fetch timeout, five-minute lease. |
| Committed action vs external delivery | Native booking tests and benchmark with notifications disabled, committed business records retained. No live provider call. |
| Media cleanup | `qa04-regressions.test.ts` retry queue, reference protection and isolated media operations; new interrupted upload/storage test. |
| Backup schedule | Source timers: production daily 03:40 Asia/Yerevan (random up to 300s), staging 03:20 local system time (random up to 300s), Persistent=true. Actual timer/last result BLOCKED pending owner evidence. |

Limitations: an in-flight provider response may be lost after delivery; email uses idempotency key, Telegram provider cannot be assumed exactly-once. Interval can overlap if a pass lasts >60s; independent SQL lease protects claims, but long-run overlap and graceful signal handling during slow I/O remain capacity/reliability follow-up. No real customer contact, no scheduler changes on deployed server.
