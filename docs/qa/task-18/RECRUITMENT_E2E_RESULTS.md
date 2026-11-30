# Execution ledger — Task 18

Base `0add0dbebfcbf611de1c0b0ff9e762b27338a3f3`; tested product commit `a05d357491a20e4b30d2a0997d43d4fe0ea2752b`. Commands run from repository root. Clean env removed inherited credentials/proxy. All local servers use disposable DBs and loopback; existing notification provider tests explicitly mock external responses. No production/staging test, no data export from deployed systems.

| Gate | Command / phase | Exit | Actual result |
|---|---|---:|---|
| G18-01 | Verify remote default/ref, compare published tree, create child | 0 | Task17 default exact commit confirmed; PASS |
| G18-02 | Original clean `npm test` | 0 | 298/298, zero fail/skip/cancel/todo, 39.282 s; PASS |
| G18-03 | Focused new regressions before correction | 1 | 2 total: 1 pass, 1 fail (moderation label/count mismatch); FAIL reproduced |
| G18-04 | Same focused cases after correction | 0 | 2/2 pass, 5.542 s; PASS |
| G18-05 | Full clean `npm test` | 0 | **300/300 pass**, zero fail/skip/cancel/todo, 43.064 s; PASS |
| G18-06 | `npm run lint` | 0 | Both TS projects pass |
| G18-07 | `npm run build` | 0 | Vite build success; existing 555.36 kB main chunk warning (not a measured regression) |
| G18-08 | `npm run test:built` initially while responsive rebuild was running | 1 | HTML HTTP 503, expected 200; failure retained. Concurrent build may have transiently removed shared dist assets; no definitive product root cause established |
| G18-09 | Retry `npm run test:built` sequentially after all builds stopped | 0 | Actual built HTML and 12 assets, production-mode runtime identity; PASS HTTP |
| G18-10 | `npm run test:browser` | 1 | Missing `/usr/lib/chromium/chromium`; wrapper engine exit 127. No browser assertions reached; BLOCKED |
| G18-11 | `npm run test:providers` | 1 | Same engine launch failure; BLOCKED |
| G18-12 | `npm run test:responsive` | 1 | Build passed, Chromium missing; BLOCKED |
| G18-13 | `npm run test:ipad` | 1 | Build passed, missing WebKit executable; BLOCKED |
| G18-14 | `npm run test:hero` | 1 | Build passed, Chromium missing; BLOCKED |
| G18-15 | `npm run test:isolation` | 0 | 10/10 pass |
| G18-16 | Isolated `npm run db:migrate`, `npm run db:check` | 0, 0 | Schema v1–3, `schemaReady=true`, `recruitment=true`, missing tables/indexes empty; 90 indexes, FK violations 0, integrity_check ok |
| G18-17 | `node --check scripts/recruitment-browser-smoke.mjs`, `git diff --check` | 0, 0 | Syntax/whitespace only |

### Commands (repeat variants as applicable)

```sh
git ls-remote --symref origin HEAD
git diff --exit-code HEAD FETCH_HEAD
git switch -c codex/qa-task-18-recruitment-20261130 0add0dbebfcbf611de1c0b0ff9e762b27338a3f3
env -i PATH="$PATH" LANG=C.UTF-8 npm test
env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx --test --test-name-pattern='QA18:' server/recruitment.test.ts
env -i PATH="$PATH" LANG=C.UTF-8 npm run lint
env -i PATH="$PATH" LANG=C.UTF-8 npm run build
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing NOTIFICATION_DELIVERY=disabled npm run test:built
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium BROWSER_DISABLE_HMR=true npm run test:browser
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium npm run test:providers
for gate in responsive ipad hero; do
  env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium npm run test:$gate
done
env -i PATH="$PATH" LANG=C.UTF-8 npm run test:isolation
qa18_dir=$(mktemp -d /tmp/yh18-gate-XXXXXX)
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$qa18_dir/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$qa18_dir/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:migrate
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$qa18_dir/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$qa18_dir/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:check
node --check scripts/recruitment-browser-smoke.mjs
git diff --check
```

Existing dependencies preinstalled; no package/lock changes. Native full suite intentionally does not force global notification delivery off (some existing tests mock provider delay/failure). New recruitment fixtures set explicit testing identity, temporary DB/media and disabled delivery. Test PDF bytes generated offline from `syntheticResume`; no real document. Existing migration/backup and profile BLOB cases ran inside full regression. No new schema migration introduced by Task18.

### Browser evidence and remaining limitations

`scripts/recruitment-browser-smoke.mjs` is explicitly gated to a disposable CI staging runner and exercises real sign-in, organizations, job drafting/submission, consented application, staff note, CV download, proposal, outcome, closing/renewal and locale/theme/viewport loops. Task18 adds actual admin archive and employer filter/label/public-hide assertion. CI browser fixture **not run here**; its host mapping/guard does not authorize external staging. `test:providers` and existing general/browser/responsive/iPad/hero gates tried, all failed before engine start. Screenshots do not exist. `test:services`, `test:header`, and load benchmark were NOT RUN (outside current recruitment scope). Real mobile and desktop visual review, accessibility, network behavior, production storage/release and real notification delivery remain unverified. Do not treat passing native/HTTP checks as proof of production readiness.
