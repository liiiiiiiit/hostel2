# Task 21 execution ledger

Base `374d8bba5deb5976014cc0c14e7eb500d2a66ffb`, local code `8357936f2f34bc7a100b49feffeaa93cfd5f5b1e`; GitHub code `52cfe79fba7a3e35258c6a3cc7c900449c244898`, identical tree `c35e7d74c52cd1a182e3d6542bfddf8c58f6bd4c`. Existing locked dependency installation. All native data temporary and synthetic, no live mutation.

| Gate | Actual result |
|---|---|
| Latest default branch fetch | PASS Task20 exact tree |
| Initial focused defect tests | 0/2; expected red: receipt hidden, registry draft mislabel |
| Final focused `QA21:` | PASS 7/7, 5.272 s |
| `npm test` final | PASS 320/320, 0 failed/skipped/cancelled/todo, 41.447 s |
| `npm run lint` | PASS both TS projects |
| `npm run build` | PASS Vite; existing chunk warning, main 555.63 kB |
| `npm run test:built` | PASS 12 asset responses and built production-mode HTML |
| `npm run test:isolation` | PASS 10/10 |
| Isolated migrate/check | PASS versions 1–3, schema/all flags true, 90 indexes, missing tables/indexes none, FK=0, integrity ok |
| `git diff --check`, `node --check scripts/central-admin-browser-smoke.mjs` | PASS syntax/whitespace |
| Actual Chromium/WebKit/isolated central UI CI | pending; no local engine claim |

Commands from repository root:

```sh
env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx --test --test-name-pattern='QA21:' server/central-admin.test.ts server/moderation.test.ts
env -i PATH="$PATH" LANG=C.UTF-8 npm test
env -i PATH="$PATH" LANG=C.UTF-8 npm run lint
env -i PATH="$PATH" LANG=C.UTF-8 npm run build
env -i PATH="$PATH" LANG=C.UTF-8 NOTIFICATION_DELIVERY=disabled npm run test:built
env -i PATH="$PATH" LANG=C.UTF-8 npm run test:isolation
QA21_DB=$(mktemp -d /tmp/yh21-gate-XXXXXX)
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$QA21_DB/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$QA21_DB/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:migrate
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$QA21_DB/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$QA21_DB/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:check
```

`scripts/central-admin-browser-smoke.mjs` now tests every visible menu entry, all 25 registry module selectors, independent SQL counts and reset of case target. Existing CI tests central export/import, case, cleanup, settings, inbox, contrast, 432 locale/theme/viewport layouts, browser screenshot and restart/recovery. Browser workflow and provider/role/moderation/demo workflows are expected to run in disposable CI, but observed CI results will be recorded separately; no production acceptance claim.
