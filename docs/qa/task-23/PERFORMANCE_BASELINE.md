# TASK 23 — performance baseline

2026-12-02, base default `d43f9e40b4fd9ae8ba14b229c87aa03c00ee819a` (Task 22). New branch `codex/qa-task-23-performance-20261202`. No standalone MASTER instructions file found; task isolation and prior QA conventions applied. No deployed database, domain, credentials or external notification provider used. SQLite/libSQL retained.

## Task 12 reproduction

Executed unchanged `node --import tsx scripts/release-load.mjs` on a new disposable database (5,001 users, 100 hostels/200 room types; 9 visible CPUs, AMD EPYC 9V74, 9.7 GiB host-reported memory, Node 24.22.3, npm 11.19.1). Original [Task 12](../../../RELEASE_PERFORMANCE.md) and [raw reproduction](evidence/task12-reproduction.json). Loopback without WAN/TLS. Different dates/hosts, so historical results are context and not a causal before/after comparison.

| Metric | Task 12 candidate run 2 | Task 23 reproduction |
|---|---:|---:|
| SEO projection p50 / p95 ms | — / 50.05 | 52.11 / 54.98 |
| SEO serialized bytes | 351,384 | 351,384 |
| Admin shell p50 / p95 ms | — / 7.40 | 4.00 / 5.56 |
| Account pagination p95 ms | 8.49 | 16.15 |
| Account search p95 ms | 13.49 | 12.48 |
| Concurrent counter writes | 160/160 | 160/160, zero errors, p95 0.12 ms |
| Parent process RSS end | 340,119,552 B | 386,793,472 B |
| Parent CPU / elapsed | 979.559 ms / — | 1,082.25 / 1,652.93 ms |

Integrity ok, FK violations 0. Five projection and twelve HTTP samples are small; p99 is deliberately not extrapolated from them. New workload reports p50/p95/p99 separately. Four-process counter is not four reservation writers, nor production capacity.

## Frontend build and startup

Fresh Vite build and manifest traversal: 567,781 initial static JS bytes; 180,634 gzip bytes; 106,744 CSS bytes; four initial graph files. Historical Task 12 candidate 565,207/179,611/105,933 bytes respectively. Current bundle still substantial; dynamic imports excluded from initial graph. No UI redesign. Current code has no frontend behavior change. Native browser launch attempted; `/usr/bin/chromium` wrapper's `/usr/lib/chromium/chromium` binary is absent. Browser first-load current run is BLOCKED locally; release readiness CI retains actual Chromium smoke/navigation observations. No Lighthouse, WAN or physical-device timing invented. Server startup 811 ms small, 817 ms large (disposable built server; excludes fixture seeding/install).

See [load measurements](LOAD_TEST_RESULTS.md), [query analysis](DATABASE_QUERY_ANALYSIS.md), and raw before/after JSON. All metrics refer to this synthetic runtime, not VPS promises. The paired measurements intentionally use the Task22 dependency lock, isolating the rental lookup change; a subsequent CI audit identified new issues in two dependencies and the release candidate updates their lock entries separately. Do not attribute later CI differences solely to the query change.
