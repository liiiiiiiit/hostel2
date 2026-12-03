# Defensive controls and evidence — TASK 26

| Control | Implementation / test |
|---|---|
| Authorized management | Admin-only GET/action with existing `platform.admin`, existing sessions and centralized action policy. Isolated guest rejection verified; legacy action policy suite retained. No provider capability added. |
| Mutation integrity | Existing write serialization, CSRF/origin guard and allowlisted Zod action input; version guard and campaign transition constraints. Coupon edit compares expected snapshot, keeps counters and code. |
| Private data | Public API projects localized render fields only; no internal name, target IDs, admin activity or customer records. Draft/paused/expired/archived never eligible. |
| Financial validation | See coupon rules: targeted bindings, account limits, concurrent usage, reviewed price, idempotency, historic price preservation. Server trusts neither browser price nor percent. |
| Content/media | React text only; constrained style types and contrast; official upload validation and creator check; same media deletion reference protection. CTA allowlisted internal public destinations. No arbitrary HTML, scripts, SVG or external URL injection. |
| Advertisement privacy | No cross-site analytics, device fingerprints, cookie tracking, personal data collection, or external delivery. Frequency storage holds only campaign key/day/version. No invented impressions/click-through counts. |
| DB/recovery | Additive marketing marker checked by pending migration and db:check/release:check, current backup guard, transaction, foreign key, separate encrypted backup/restore tested. |
| Operational controls | Hosted automatic deployment disabled for branch; no production action or demo creation. Prior owner acceptance gates (admin MFA or approved control, TLS and monitoring, verified backup) remain. |

Defensive regression only: no claim that all vulnerabilities have been eliminated. Exact executed CI and local test evidence is in `MARKETING_TEST_RESULTS.md`. Do not run browser/QA load tests against production. Manual privacy/UX and physical devices are still owner checks.
