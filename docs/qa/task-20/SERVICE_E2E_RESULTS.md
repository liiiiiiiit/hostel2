# Task 20 execution ledger

Base `46d2773afa36f85532732a35135b03763e2dd9b5`; local code `1bd7a802f26e77890324582bc76c8e420aac8fb9`; remote code `6f97fee582ffcb1e2fa43776d0b2bcf51057c7c8`, identical tree `08049d33f55a99cd8aed54b509c27c1cdc6496bd`. Node v24.22.3; npm 11.19.1; existing locked dependencies. Clean environment and temporary localhost SQLite with notifications disabled for targeted fixture. Native suite retains its synthetic mocked integration tests. No live data used.

| Gate | Command/phase | Exit | Actual |
|---|---|---:|---|
| G20-01 | `git fetch origin HEAD`, compare default tree | 0 | Latest Task19 base |
| G20-02 | Focused two initial regressions before correction | 1 | 0/2 pass; HTTP 200 vs 409 and missing projection undefined vs false |
| G20-03 | Focused QA20 tests after correction | 0 | 7/7 |
| G20-04 | `npm test` final | 0 | **313/313**, 0 failed/skipped/cancelled/todo, 41.912 s |
| G20-05 | `npm run lint` final | 0 | Both TS projects pass (initial edit syntax error corrected before final run) |
| G20-06 | `npm run build` | 0 | Vite successful; main chunk 555.63 kB, existing >500 kB warning |
| G20-07 | `npm run test:built` | 0 | Built production-mode HTML + 12 assets |
| G20-08 | `npm run test:isolation` | 0 | 10/10 |
| G20-09 | isolated `npm run db:migrate`, `npm run db:check` | 0/0 | versions 1–3, schema/all flags true, serviceProviders=true, 90 indexes, FK=0, integrity ok |
| G20-10 | `npm run test:services` local | 1 | BLOCKED before browser launch: Chromium binary missing, exit 127 |
| G20-11 | `git diff --check`, `node --check scripts/services-browser-smoke.mjs` | 0/0 | Syntax only |
| G20-12 | GitHub Actions browser/responsive/iPad and disposable provider E2E | PASS | Four workflows succeeded on PR #24 head `6e16624c4f1e08418ef620a26ab504afead74eb4` |

Commands from repo root:

```sh
env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx --test --test-name-pattern='QA20:' server/services.test.ts server/service-providers.test.ts src/utils/service-workflow.test.ts
env -i PATH="$PATH" LANG=C.UTF-8 npm test
env -i PATH="$PATH" LANG=C.UTF-8 npm run lint
env -i PATH="$PATH" LANG=C.UTF-8 npm run build
env -i PATH="$PATH" LANG=C.UTF-8 NOTIFICATION_DELIVERY=disabled npm run test:built
env -i PATH="$PATH" LANG=C.UTF-8 npm run test:isolation
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium npm run test:services
QA20_DB=$(mktemp -d /tmp/yh20-gate-XXXXXX)
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$QA20_DB/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$QA20_DB/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:migrate
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$QA20_DB/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$QA20_DB/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:check
```

Existing `.github/workflows/browser-audit.yml` runs services browser, general workflows, providers, four-language responsiveness and WebKit. Existing isolated staging workflow starts only a disposable runner and invokes `verifyServiceProviderUI`. Task20 adds admin terminal closed dropdown and category deactivation/reactivation UI assertions. Local browser execution did not produce screenshots; CI supplied actual successful browser evidence. No production/staging deployment, merge or default-branch change requested.

## Observed GitHub Actions results (PR #24)

All four PR-triggered workflows reached completed/success on commit `6e16624c4f1e08418ef620a26ab504afead74eb4` before this documentation-only evidence update.

| Workflow | Actual outcome |
|---|---|
| [Browser and responsive audit](https://github.com/liiiiiiiit/hostel2/actions/runs/46351313448) | All six jobs success: browser, four language responsive jobs, iPad-WebKit. Service-specific step completed successfully, including added closed-select and category assertions; actual log confirms 176 directory/detail layouts across four languages, two themes and eleven widths, contacts/maps, request/restart, failed request/retry and unpublication without page errors. General provider-browser step also passes inherited Task19 tour workflow and restart. |
| [Staging isolation](https://github.com/liiiiiiiit/hostel2/actions/runs/46351313472) | Success; actual log confirms service-provider administrator UI, login, shared multilingual listing editor, scoped images, moderation, customer consent/private tracking, request status/profile persistence and 432 locale/theme/viewport layouts. Synthetic HTTPS, media, restore and integrity also passed. |
| [Persistence and recovery](https://github.com/liiiiiiiit/hostel2/actions/runs/46351313474) | Success |
| [Release readiness measurements](https://github.com/liiiiiiiit/hostel2/actions/runs/46351313520) | Success |

Browser job ID 141625262935; isolated staging job ID 141625262594. Logs inspected directly, not inferred from test scripts. This is an isolated CI acceptance result for the tested code, not a guarantee of deployed VPS readiness. PR remains draft and unmerged. Any later runs on documentation-only commits are separate from the verified code run above.
