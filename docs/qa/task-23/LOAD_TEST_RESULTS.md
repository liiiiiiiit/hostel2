# Bounded synthetic load — actual results

Reproduce after `npm ci` and `npm run build` using `npm run test:qa23-load`. Script generates a new private temp root, clears inherited app credentials/config, uses only loopback and disables notification delivery. It refuses external target selection by design. Built `server/dev.ts`, real SQLite, actual API/SSR, no production/shared resource. Driver does not emulate JS hydration or client filter interactions; hostels/rentals/jobs/tours HTML plus the shared catalogue API represent discovery and availability reads. Service directory paginated API separately. No CDN, proxy or WAN. 10 equal route slots: homepage, catalogue, hostel/rental/job/tour HTML, service list, authenticated admin shell, users page, users search. Warm each route once; closed-loop 30/30/50/100/120 requests respectively, no think time. Each stage stops escalation on p95 > 2,000 ms, errors > 1%, server peak RSS > 1,000,000 KiB, or free memory < 1 GB. Request timeout 8 seconds. Very short burst, not soak. Stage limits assessed at end (not a continuous resource monitor). p99 nearest-rank; only three observations per route in initial 30-request stage.

| Dataset | Published hostels / room types | Rentals | Users incl admin | Jobs / tours / services each |
|---|---:|---:|---:|---:|
| Small | 10 / 20 | 20 | 101 | 10 |
| Large | 100 / 200 | 250 | 5,001 | 100 |

Sequential same-host before/after: same counts, fixture shapes, workload, environment; fresh random IDs each time. No overlapping QA during recorded runs. Raw [before](evidence/load-before.json), [after](evidence/load-after.json). Reported host 9 CPUs and 9.7 GiB, not dedicated quota. CPU ticks in `/proc/PID/stat` are kernel ticks, not utilization percentage; RSS/peak of actual web child, excludes driver/worker. No production test.

| Dataset / concurrency | n | Before req/s | Before p95 ms | After req/s | After p50 ms | After p95 ms | After p99 ms | After errors | After peak RSS KiB |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Small 1 | 30 | 55.26 | 71.21 | 51.10 | 16.53 | 50.27 | 61.15 | 0 | 187332 |
| Small 10 | 30 | 71.27 | 286.73 | 64.48 | 139.05 | 325.46 | 406.11 | 0 | 196796 |
| Small 25 | 50 | 55.12 | 887.86 | 63.87 | 292.04 | 766.55 | 780.19 | 0 | 272272 |
| Small 50 | 100 | 74.98 | 1118.88 | 78.48 | 534.76 | 1156.62 | 1158.16 | 0 | 329324 |
| Small 100 | 120 | 79.54 | 1476.18 | 81.15 | 1282.79 | 1445.18 | 1454.14 | 0 | 372140 |
| Large 1 | 30 | 11.74 | 224.96 | 11.95 | 105.13 | 253.84 | 263.10 | 0 | 371072 |
| Large 10 | 30 | 11.99 | 1725.52 | 12.14 | 794.94 | 1644.40 | 2225.09 | 0 | 419068 |
| Large 25 | 50 | 12.83 | 3888.26 | 12.53 | 1456.92 | **3982.39** | 3988.46 | 0 | 451680 |
| Large 50 and 100 | — | — | — | — | — | — | — | — | NOT RUN (threshold) |

440 read requests each run, 880 combined; zero HTTP/transport errors. Large 25 exceeded latency threshold in both runs, so intentionally stopped. This is a valid measured non-acceptance of that stage, not a pass of high-load SLA. Results vary; no overall latency improvement claim. On large dataset, initial p50 for homepage 111.89 ms, catalogue 253.84 ms (3,829,223 bytes), hostel 116.23 ms, rentals 112.64 ms, jobs 109.60 ms, tours 113.22 ms, services 3.22 ms, dashboard shell 3.86 ms, admin page 5.67 ms, search 10.54 ms. Services paginated 27,226 bytes; shell 981 bytes. Public availability contract includes 91 days; full client state remains large. Raw evidence includes durations, bytes, per-route percentiles, DB/WAL/SHM sizes and CPU ticks for every stage.

**Writes**: separate bounded phase: two concurrent identical booking attempts, plus two concurrent identical job application attempts, normal HTTP idempotency and rate limit; separate worker `--once` concurrently launched (precise transaction-overlap duration not instrumented). Candidate small booking pair 73.65/127.73 ms, applications 55.64/94.48 ms; large booking 309.33/566.56 ms, applications 275.43/505.76 ms. Both actions succeed twice but commit exactly one booking and one application per dataset; worker exit 0, reopened DB integrity ok/FK 0. These four submissions are reliability smoke, not write saturation throughput. No actual customer contacts.

Independent [final dependency-lock CI workload](evidence/ci-qa23-load.json), [run 46908430778](https://github.com/liiiiiiiit/hostel2/actions/runs/46908430778): 440 further read requests, zero errors, small 100 at 86.50 req/s p95 1,359.11 ms; large 10 at 11.94 req/s p95 1,536.46 ms; large 25 at 11.93 req/s p95 4,181.60 ms (stop, 50/100 not run). Both datasets one committed booking and application, worker exit 0, integrity ok and no FK violations. This reproduces the threshold boundary without implying direct same-host latency comparison. Total 1,320 measured reads across the controlled pair and independent CI.
