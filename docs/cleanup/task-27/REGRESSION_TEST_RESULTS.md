# Regression test results

The baseline and cleanup were exercised in separate worktrees with Node 24.22.3 and npm 11.21.3. Runtime tests used fresh SQLite databases, isolated media, loopback bindings and either blank external credentials or mocked delivery. Test code, retries, timeouts and assertions in the repository are unchanged.

| Command or check | Baseline | Cleanup |
| --- | --- | --- |
| `npm ci --include=dev` | Pass | Pass |
| `npm run lint` (root plus API) | Pass, 0 errors | Pass, 0 errors |
| `npm test` with ambient proxy configuration after avoiding the notification fixture hang | 317/337 | 317/337 |
| Same Node test entry points, proxy-free environment, test concurrency 3 | 337/337 | 337/337 |
| `npm run build` | Pass | Pass |
| `npm run db:migrate` and `npm run db:check` on temporary data | Pass, v1–v3, 92 indexes, zero FK violations, integrity OK | Same |
| `npm run release:check` with an ordinary test configuration | Expected status 2 for missing release configuration | Same |
| `npm run release:check` with release-shaped values and a disposable database | Automated checks pass, manual approvals outstanding | Same |
| `npm run test:isolation` | Pass | Pass |
| `npm run test:built` | Pass | Pass |
| `npm run test:qa24-ecosystem` | Pass | Pass |
| `npm run test:release-load` and `npm run test:qa23-load` | Pass | Pass |
| `npm run release:assets` | Pass | Pass |
| `npm audit --json` | 0 reported vulnerabilities | 0 reported vulnerabilities |

The first attempt set notification delivery to disabled globally. That blocked the existing unit test that waits for a mocked delivery to start. A retry allowing that mock exercised 337 tests. Both revisions then failed the exact same 20 tests with loopback `UND_ERR_SOCKET` while HTTP proxy settings were present. Running with no proxy and default concurrency reduced the socket failures, but subprocess failures and timeouts remained. Both complete test sets passed with an empty inherited environment, loopback bypass and three concurrent test files. The exact file patterns came from the package test script:

```bash
env -i PATH="$PATH" LANG=C.UTF-8 NO_PROXY=127.0.0.1,localhost NODE_USE_ENV_PROXY=0 DOTENV_CONFIG_PATH=/dev/null \
  node --import tsx --test --test-concurrency=3 src/**/*.test.ts server/*.test.ts
```

QA24 exercised the full requested synthetic fixture, including 20 hostels, 80 room types, 100 rentals, 100 jobs, 50 tours, 100 services, 50 articles and 300 reservations. It exercised host/reception, role authorization, provider transitions, bookings or inquiries, reviews, notification processing, and verified recovery. Independent load tests used disposable SQLite/catalogues on loopback. No result in this report used a real service account or live data.

## Browser tests

The table records successful completed attempts where available and otherwise reports the observed failure. Renderer exits, startup timeouts and localized browser readiness assertions were observed across attempts. Chromium version 158.0.8127.0 was used as an alternate after the supplied wrapper and Debian build proved unavailable in the executor. Playwright Firefox and WebKit were used with disposable local browser profiles.

| Command / engine | Baseline | Cleanup |
| --- | --- | --- |
<!-- browser-status-start -->
| `test:browser` (Chromium full workflow) | Renderer exit or workflow timeout | Renderer exit or workflow timeout |
| `test:responsive` (Chromium site-wide responsive) | Renderer exit or API-response timeout | Renderer exit or API-response timeout |
| `test:ipad` (WebKit iPad search) | API-response timeout or navigation failure | API-response timeout or navigation failure |
| `test:hero` (Chromium hero) | Pass | Pass |
| `test:providers` (Chromium providers) | Pass | Pass |
| `test:services` (Chromium services) | Pass | Pass |
| `test:header` (Chromium header) | Pass | Pass |
| `scripts/frontend-qa-browser.mjs` (Chromium focused frontend QA22) | Pass | Pass |
| `scripts/frontend-qa-browser.mjs` (Firefox focused frontend QA22) | Pass | Pass |
| `scripts/admin-redesign-browser.mjs` (Chromium admin QA25) | Timed out or renderer exited | Timed out or renderer exited |
| `scripts/admin-redesign-browser.mjs` (Firefox admin QA25) | Overview count did not become visible within the test timeout | Overview count did not become visible within the test timeout |
| `scripts/admin-redesign-browser.mjs` (WebKit admin QA25) | Pass | Pass |
| `scripts/marketing-browser.mjs` (Chromium marketing QA26) | Pass | Pass |
| `scripts/marketing-browser.mjs` (Firefox marketing QA26) | Pass | Renderer exit or campaign timeout |
| `scripts/marketing-browser.mjs` (WebKit marketing QA26) | Pass | Pass |
| `scripts/release-browser-smoke.mjs` (Chromium release CSP/SEO) | Pass | Pass |
<!-- browser-status-end -->

The required widths are 320, 360, 390, 430, 640, 768, 820, 1024, 1366 and 1920. QA25 WebKit passed 208 locale/theme/viewport checks per revision across all requested widths. QA26 Chromium and WebKit passed 64 responsive campaign layouts per revision. Dedicated full-site responsive and iPad acceptance remain incomplete. Physical mobile devices were unavailable.

`scripts/persistence-smoke.mjs` and `scripts/staging-smoke.mjs` require their dedicated disposable Actions fixtures, including writable isolated `/opt` prefixes and Nginx/HTTPS setup. Neither was run on a VPS. Related unit/integration, built HTTP, release-browser and ecosystem/restore checks ran as recorded above.
