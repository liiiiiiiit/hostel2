# Baseline and cleanup metrics

Baseline `45a06378a412170f9fb85dd19199bbd35775a2ee`. Measured in separate checkouts on the same Node 24.22.3/npm 11.21.3 Linux environment.

| Metric | Baseline | Cleanup |
| --- | ---: | ---: |
| Tracked files, including these reports | 695 | 660 |
| Tracked bytes before the 12 new reports and README report link | 22,482,189 | 12,032,483 |
| JS and TS files, including tests | 328 | 326 |
| Physical lines in JS and TS (includes comments and blank lines) | 40,666 | 38,585 |
| Production JS/TS lines | 29,527 | 27,446 |
| Test and QA JS/TS lines | 10,702 | 10,702 |
| Runtime direct dependencies | 14 | 14 |
| Development direct dependencies | 10 | 8 |
| Packages installed by `npm ci --include=dev` | 233 | 223 |
| Total `dist/` bytes | 1,451,526 | 1,440,360 |
| Total JavaScript bytes in `dist/` | 1,282,281 | 1,276,974 |
| Total CSS bytes in `dist/` | 131,613 | 125,754 |
| Initial JavaScript bytes (`release:assets`) | 595,515 | 594,076 |
| Initial CSS bytes (`release:assets`) | 113,011 | 107,152 |
| Vite build time, median of three alternating runs | 1.78 s | 1.27 s |
| TypeScript diagnostics, normal lint | 0 | 0 |
| Node suite cases passed under the bounded, proxy-free runner | 337/337 | 337/337 |
| Distinct explicitly registered API method/path pairs in development | 41 | 41 |
| Localized public template shapes / private account workspace destinations | 17 / 8 | 17 / 8 |

Tracked bytes are Git object sizes summed per path (excluding Git metadata, generated dependencies and build output). Code counts include `.ts`, `.tsx`, `.js` and `.mjs`. Production includes the browser/server/adapter code and worker. Tests include `*.test.*` and smoke/browser/load scripts. Other scripts and Vite config account for the difference between total and the two line categories. Git reports 2,116 deleted JS/TS lines and 35 added JS/TS lines. It also reports 73 separately deleted CSS lines. Forty-five editor images account for 10,348,032 bytes of tracked payload. Historical Git objects remain recoverable. The build still emits the baseline warning about a minified chunk exceeding 500 kB.

## Loopback sample

Three alternating starts per version. Each start used a fresh SQLite database, built client, local media, disabled external delivery and a loopback listener. After ten warmups, 100 sequential reads each of `/api/health` and `/api/app` were recorded. Median of per-run percentiles is shown in milliseconds. The measured requests had zero errors on both versions. See [regression results](REGRESSION_TEST_RESULTS.md) for the independent release and QA23 load workloads and test counts.

| Metric | Baseline | Cleanup |
| --- | ---: | ---: |
| Startup to ready log (ms) | 1,043.2 | 1,010.2 |
| Server process RSS after reads (KiB) | 190,248 | 186,776 |
| Health p50 / p95 / p99 (ms) | 1.08 / 3.01 / 4.47 | 0.86 / 3.43 / 5.42 |
| Public state p50 / p95 / p99 (ms) | 9.48 / 14.96 / 24.43 | 8.51 / 13.37 / 27.49 |
| Combined sequential request throughput (requests/s) | 184.0 | 189.1 |

This small benchmark was collected during other fixture runs. It supports comparison within this environment only. The asset reduction is measured directly. No live throughput, latency or memory improvement is claimed.
