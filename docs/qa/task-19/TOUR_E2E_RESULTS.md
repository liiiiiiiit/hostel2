# Task 19 execution ledger

Base `fbc5987c6cf9549bb1a98f2d2c0a1f08c33aac23`, local code commit `cad1fffae266e7be055cf8715f7b3628cb4a673d`; published code commit `540b3338aee7ba8d8e905f30c8150354d5410e60` with identical tree `fd064818b506cbc381036e264071a084626e1394`. Node 24.22.3 / npm 11.19.1. Test environment clean; local temporary databases; synthetic accounts and loopback; no production/staging changes. Installed from lockfile (`npm ci --include=dev`, 233 packages, exit 0). No new migration.

| Gate | Command | Exit | Observed |
|---|---|---:|---|
| G19-01 | `git ls-remote --symref origin HEAD` | 0 | Task18 exact default branch and SHA confirmed |
| G19-02 | Focused legacy status-label regression before correction | 1 | Actual Published vs expected Pending review (Persian); red |
| G19-03 | Focused admin public eligibility regression before correction | 1 | Missing server field undefined vs false; red |
| G19-04 | `node --import tsx --test server/task19-tour.test.ts src/utils/tour-status.test.ts` | 0 | 6/6, including confirmed cancellation/reopening; green |
| G19-05 | Final `npm test` | 0 | 306/306, 0 failed/skipped/cancelled/todo, 37.780 s |
| G19-06 | `npm run lint` | 0 | Both TS projects pass |
| G19-07 | `npm run build` | 0 | Vite production bundle; existing >500 kB warning; 555.46 kB initial main chunk |
| G19-08 | `npm run test:built` | 0 | HTTP production-mode HTML and 12 assets, runtime identity |
| G19-09 | `npm run test:providers` | 1 | Chromium runner missing executable, exit 127; BLOCKED |
| G19-10 | `npm run test:browser` | 1 | Same missing Chromium binary; BLOCKED |
| G19-11 | `npm run test:responsive` | 1 | Build passed, Chromium launch blocked |
| G19-12 | `npm run test:ipad` | 1 | Build passed, Playwright WebKit executable absent; BLOCKED |
| G19-13 | `npm run test:hero` | 1 | Build passed, Chromium launch blocked |
| G19-14 | `npm run test:isolation` | 0 | 10/10 |
| G19-15 | isolated `npm run db:migrate`, `npm run db:check` | 0 / 0 | Versions 1–3, all flags true, 90 indexes, no missing tables/indexes or provider orphans; FK 0, integrity `ok` |
| G19-16 | `node --check scripts/provider-browser-smoke.mjs`, `git diff --check` | 0 / 0 | Syntax and whitespace |

Representative exact invocations from repository root:

```sh
env -i PATH="$PATH" LANG=C.UTF-8 npm test
env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx --test server/task19-tour.test.ts src/utils/tour-status.test.ts
env -i PATH="$PATH" LANG=C.UTF-8 npm run lint
env -i PATH="$PATH" LANG=C.UTF-8 npm run build
env -i PATH="$PATH" LANG=C.UTF-8 NOTIFICATION_DELIVERY=disabled npm run test:built
for gate in providers browser responsive ipad hero; do
  env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium BROWSER_DISABLE_HMR=true npm run test:$gate
done
env -i PATH="$PATH" LANG=C.UTF-8 npm run test:isolation
QA19_DB=$(mktemp -d /tmp/yh19-gate-XXXXXX)
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$QA19_DB/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$QA19_DB/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:migrate
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$QA19_DB/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$QA19_DB/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:check
node --check scripts/provider-browser-smoke.mjs
git diff --check
```

## Browser acceptance

Existing `test:providers` workflow covers admin account creation, unified sign-in, tour edit/moderation, guest booking, provider confirmation, admin oversight, server restart and persisted tracking. Task19 adds provider pending/published label assertions, actual homepage tour click/navigation, tour card rendering and 390 px horizontal-overflow assertion. Both Chromium and WebKit failed before browser assertions; no screenshots. Re-run these gates in browser-equipped authorized local/CI environment before release. Desktop/mobile, iPad Safari, accessibility, browser refresh and actual responsive checks are **BLOCKED**, not passed. Additional unrelated service/header/load tests were not run for this task. Native API and new test results must not be mistaken for real browser acceptance.
