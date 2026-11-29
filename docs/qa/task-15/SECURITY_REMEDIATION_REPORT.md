# TASK 15 — Remediation, regression evidence and release gates

Date 2026-11-29. Current default and accepted parent `411da08e8f01cdad86885dc53e18116ee6ef8388` (`codex/qa-task-14-database-persistence-20261129`), verified both GitHub metadata and remote HEAD. Local child `codex/qa-task-15-security-review-20261129`. Tested application/config/test commit `ae571d462bed9083df92611276ab6d8f94295642`; following report commit is documentation only. No merge, production or staging change, new dependency or database migration. Prior Task14 fixes retained. Pinned dependencies already installed at Task13; Node 24.22.3/npm 11.19.1.

## Corrective changes

| ID | Evidence / scope | Change | Regression and status |
| --- | --- | --- | --- |
| S15-01 | Public property verification data contract contained staff reviewer metadata; public UI consumes badge, date and explanatory note, not reviewer identity. Static source comparison. | `server/public-state.ts`: minimize internal reviewer metadata in public projection, preserve public status/explanation, assigned manager/admin record and source state. | New pure normal projection check; final full suite passes. FIXED |
| S15-02 | Source review identified inconsistent common response-header/noindex application for API alias and early environment route. | `release-http.ts`: uniform API noindex handling. `api.ts`: mount common security header middleware before environment route. No auth or cache policy weakened. | New normal HTTP assertions for four standard API endpoints, headers and non-indexing; existing built client/regression passed. FIXED |
| S15-03 | Publication protection for QA branch | `vercel.json` explicitly disables QA15 hosted previews; existing QA prefix runtime guard retained, environment regression adds this branch. | `test:isolation` 10/10 PASS; no deployment performed. |

The two findings arose from defensive source review. No exploit reproduction or active attack was constructed to demonstrate them. The corresponding regression verifies the corrected data/header contract under routine legitimate use. New tests in `server/task15-defensive.test.ts`: positive salted verifier/cookie-policy and complete action policy metadata, public verifier projection, ordinary HTTP headers and registration/logout/login, routine owner dashboard scopes with two independent owners for every provider type plus dual capability. These cover controls, not penetration resistance.

## Execution ledger

| Case | Command | Actual | Exit | Status |
| --- | --- | --- | ---: | --- |
| R15-01 | `git ls-remote --symref origin HEAD` and GitHub repository metadata | Verified published Task14 default SHA, matching local tree | 0 | PASS |
| R15-02 | Baseline `npm test` | 287 pass, 0 fail/skip, 37363.747996 ms | 0 | PASS |
| R15-03 | Baseline `npm run lint` | Both TS projects | 0 | PASS |
| R15-04 | `npm audit --audit-level=moderate` | Advisory tool reported `found 0 vulnerabilities` | 0 | PASS (advisory metadata only) |
| R15-05 | Initial focused `node --import tsx --test server/task15-defensive.test.ts` | 3/4 pass; ordinary owner fixture failed at redundant additional login after successful owner list reads | 1 | FAIL (fixture design; preserved) |
| R15-06 | Focused rerun with ordinary shared identity session reuse | 4/4, no fail/skip, 6944.41757 ms | 0 | PASS |
| R15-07 | Final `npm run lint` | Two TS projects | 0 | PASS |
| R15-08 | Final `npm test` | **291/291 pass, 0 fail, 0 skip/cancel/todo**, 38547.892479 ms | 0 | PASS |
| R15-09 | `npm run build` | Vite output; existing >500 kB chunk warning | 0 | PASS |
| R15-10 | `npm run test:built` | Actual local built HTML + 12 assets, runtime identity | 0 | PASS |
| R15-11 | `npm run test:browser` | Chromium executable absent, no UI assertion completed | 1 | BLOCKED |
| R15-12 | `npm run test:responsive` | Build succeeds; Chromium executable absent | 1 | BLOCKED |
| R15-13 | `npm run test:ipad` | WebKit executable absent | 1 | BLOCKED |
| R15-14 | `npm run test:hero` | Chromium executable absent | 1 | BLOCKED |
| R15-15 | `npm run test:isolation` | 10 pass, 0 fail | 0 | PASS |
| R15-16 | Isolated `npm run db:migrate`, `npm run db:check` | v1,2,3; schemaReady=true, 90 named explicit indexes, missingTables/Indexes=[], FK violations=0, integrity ok | 0,0 | PASS |
| R15-17 | Bounded tracked-file/config/frontend-secret-reference inspection | Only `.env.example` matched tracked env/db/archive/key/manifest name patterns; no reviewed server-secret env references in frontend | 0 (filename scan) | INSPECTED; not exhaustive secret scan |
| R15-18 | Dedicated attack tests, offensive automation, exploit reproduction, live staging/production, actual MFA edge and log audit | Not performed. Browser engine and real operational acceptance incomplete. | — | NOT RUN |

Initial fixture failure: all five provider owner list diagnostics completed before a redundant new login for a previously signed-in identity failed. The application has a bounded normal login budget; the corrected test uses one legitimate authenticated session per synthetic user and reuses it for authorized additional workspaces, matching actual user behavior. No rate-limiter configuration, security check or assertion was changed or bypassed. First failure evidence remains `[3 pass, 1 fail; ordinary login assertion false]`; rerun passed every original ownership comparison. No exploit or account-enumeration/credential-guessing scenario was attempted.

### Exact command context

```sh
git status --short --branch
git ls-remote --symref origin HEAD
git switch -c codex/qa-task-15-security-review-20261129 --no-track origin/codex/qa-task-14-database-persistence-20261129
env -i PATH="$PATH" LANG=C.UTF-8 npm test
env -i PATH="$PATH" LANG=C.UTF-8 npm run lint
npm audit --audit-level=moderate
env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx --test server/task15-defensive.test.ts
env -i PATH="$PATH" LANG=C.UTF-8 npm run lint
env -i PATH="$PATH" LANG=C.UTF-8 npm test
env -i PATH="$PATH" LANG=C.UTF-8 npm run build
for qa_gate in test:built test:browser test:responsive test:ipad test:hero test:isolation; do
  env -i PATH="$PATH" LANG=C.UTF-8 HOST=127.0.0.1 NOTIFICATION_DELIVERY=disabled BROWSER_PATH=/usr/bin/chromium BROWSER_DISABLE_HMR=true npm run "$qa_gate"
done
qa15_dir=$(mktemp -d /tmp/yhqa15-check-XXXXXXXX)
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$qa15_dir/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$qa15_dir/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:migrate
env -i PATH="$PATH" LANG=C.UTF-8 APP_ENV=testing DATABASE_URL="file:$qa15_dir/test.db" MEDIA_STORAGE=local MEDIA_DIRECTORY="$qa15_dir/media" NOTIFICATION_DELIVERY=disabled DEMO_MODE=false npm run db:check
git diff --cached --check
```

Gate stdout/stderr captured privately in `/tmp/yh15-*.log`; safe aggregate excerpt: `tests 291 / pass 291 / fail 0; isolation pass 10; schemaReady=true; foreignKeyViolations=0; integrity_check=ok; found 0 vulnerabilities`. The browser gate reported missing Chromium/WebKit executables; no screenshot asserted. Normal ownership diagnostics: two manager owners (4 records), two employers (4), two tours (4), two rentals (4), two service providers (16). No real user/email/cookie/token/resume/export contents released.

## Open risk gates and proposed remediation

| Priority | Owner-approved action | Acceptance criteria |
| --- | --- | --- |
| P1 HIGH **RELEASE BLOCKER** | Native MFA or independently enforced reviewed MFA/sign-in control for administrator accounts | Verify administrative enrollment/recovery, protected access for all admin paths, revocation and operator policy. Native MFA not present; external control not assumed. No simple boolean declaration accepted. |
| P1 HIGH **RELEASE BLOCKER** | Verify actual configured TLS, proxy, private deployment credential/backup/media access, logging and role lifecycle | Owner-authorized operational review and evidence, not local header or template inference. |
| P1 HIGH acceptance gate | Complete normal browser journeys and appropriate independent defensive security assessment | Real engine on disposable runner, role/logout/locale and ordinary privacy UI, no incomplete PASS. Dedicated offensive tests remain outside this task's executed scope. |
| P2 | Review password strength and registration recovery UX by security and owner | Longer single-factor password policy consistent with OWASP guidance, safe compatibility plan, reviewed generic responses/abuse controls. No destructive invalidation of legitimate users. |
| P2 | Data retention and private media/resume handling | Consent/purpose/minimum access; reviewed retention, verification, backup and operator policy. No production deletion during QA. |

See [OWASP ASVS](https://owasp.org/projects/ASVS) and [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html). No finding with Critical severity was verified; the two defensively corrected source issues do not remove open high-severity release gates or establish comprehensive security. Production release remains **NOT APPROVED**.
