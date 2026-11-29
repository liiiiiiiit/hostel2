# Test execution ledger — Task 17

Source SHA `5619362923b949b9b13328eae32c9e6036c7b873`, base `e5de981f9054ce59801ad5a82093984cf92c85df`. Commands run from repository root. Clean process environment eliminates inherited external credential/proxy configuration. Native owned fixtures explicitly use disposable files and disabled notifications; existing delayed/failure provider tests mock their external requests. `npm test` intentionally does not globally disable mock delivery. No deployment, production/staging records or synthetic requests to public endpoints.

| ID | Command / phase | Exit | Actual / result |
|---|---|---:|---|
| G17-01 | `git ls-remote --symref origin HEAD`, remote Task16 head, local branch switch/tree comparison | 0 | Verified default Task16 SHA, clean child branch from published base; PASS |
| G17-02 | Clean `npm test` on original code | 0 | 293/293, 0 fail/skip/cancel/todo (37.935s); PASS |
| G17-03 | Focused new file before corrections | 1 | 4 total, 1 pass, 3 fail. Actual contact accepted, retry two distinct IDs, pending jump to completed; FAIL (product evidence) |
| G17-04 | First focused post-fix run | 0 | 5/5 pass including migration/restart |
| G17-05 | First full post-fix clean `npm test` | 1 | 298 total, 293 pass, 5 fail; existing demo generator skipped required inquiry transitions. Preserved failure evidence. Changed demo generator to follow legal paths while retaining exact final statuses; no assertions weakened |
| G17-06 | Expanded focused run after additional property/capability scenarios | 1 | 4 pass, 1 fail on missing moderation result: query defaults to pending_review while test wanted approved. Corrected fixture query to `status=all`; no expectation removed. Test setup failure |
| G17-07 | Final expanded focused run | 0 | 5/5, no skip/fail/cancel; PASS |
| G17-08 | Clean `npm run lint`, repeated after final fixes | 0, 0 | Both TypeScript projects pass |
| G17-09 | Final clean `npm test` | 0 | **298/298 PASS**, zero fail/skip/cancel/todo, 44.546s. All previous Task16 and demo tests pass |
| G17-10 | `npm run build` | 0 | Vite build passes, main chunk 555.36 kB existing size warning; rental detail lazy chunk 75.44 kB (24.08 kB gzip) includes shared contact validation. No isolated performance benchmark |
| G17-11 | `npm run test:built` | 0 | Built production-mode HTML plus 12 assets, no staging identity leakage. PASS HTTP, not browser |
| G17-12 | `npm run test:browser` | 1 | Chromium wrapper exists but `/usr/lib/chromium/chromium` missing (engine exit 127); BLOCKED before first assertion |
| G17-13 | `npm run test:responsive` | 1 | Build passes; same Chromium launch failure; BLOCKED |
| G17-14 | `npm run test:ipad` | 1 | Build passes, `webkit-2370/pw_run.sh` missing; BLOCKED |
| G17-15 | `npm run test:hero` | 1 | Build passes; Chromium missing; BLOCKED |
| G17-16 | `npm run test:isolation` | 0 | 10/10 pass |
| G17-17 | Isolated `npm run db:migrate` and `npm run db:check` | 0, 0 | v1–3, rentalOwners=true including new module readiness, schemaReady=true, missingTables=[], missingIndexes=[], 90 explicit indexes, foreignKeyViolations=0, integrity_check=ok |
| G17-18 | `node --check scripts/browser-smoke.mjs`, `git diff --check` | 0, 0 | Syntax/whitespace check only |

## Exact commands

```sh
git ls-remote --symref origin HEAD
git ls-remote --heads origin refs/heads/codex/qa-task-16-hostel-booking-20261129
git switch -c codex/qa-task-17-rental-marketplace-20261129 e5de981f9054ce59801ad5a82093984cf92c85df
env -i PATH="$PATH" LANG=C.UTF-8 npm test
env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx --test server/task17-rental.test.ts
env -i PATH="$PATH" LANG=C.UTF-8 npm run lint
env -i PATH="$PATH" LANG=C.UTF-8 npm run build
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing NOTIFICATION_DELIVERY=disabled npm run test:built
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium BROWSER_DISABLE_HMR=true npm run test:browser
for gate in responsive ipad hero; do
  env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium npm run test:$gate
done
env -i PATH="$PATH" LANG=C.UTF-8 npm run test:isolation
qa17_dir=$(mktemp -d /tmp/yh17-gate-XXXXXX)
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$qa17_dir/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$qa17_dir/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:migrate
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$qa17_dir/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$qa17_dir/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:check
node --check scripts/browser-smoke.mjs
git diff --check
```

Dependencies were already installed in the isolated repository. No dependency/lockfile changes. The gate DB was a separate freshly initialized file. The first failure outputs are documented in the functional report. No screenshot exists because browser launch failed; not a browser pass.

## Browser scenarios and missing evidence

Current local Playwright suite already builds an apartment, checks public coordinates/map links in four languages and widths, and tests saved places/comparison. Task17 extends it with a legitimate invalid contact form, valid form, two synchronous submit events, one actual HTTP create request, present retry key, and tracking coordination notice. All are implemented; none reached browser execution on this host. `scripts/rental-owner-browser-smoke.mjs` also exercises account editor, upload, moderation, consented inquiry, status, profile, four languages × two themes × nine widths on a strictly isolated CI staging fixture; its guard requires CI and does not authorize real staging. Not run here. `test:providers`, `test:services`, `test:header` and `test:release-load` are outside this rental-specific gate and NOT RUN. Actual maps loading, mobile layout, keyboard/accessibility, four-language visual checks, deployed runtime and long-running performance remain unverified. Owner-approved CI/browser execution in a disposable environment and deployment-specific migration review are remaining release gates.
