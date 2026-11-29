# TASK 15 — Defensive application security audit

Date: 2026-11-29 (Asia/Yerevan). **PARTIAL — defensive review and ordinary regressions complete; comprehensive penetration/operational acceptance NOT RUN.** No production or staging requests, credential disclosure, deployment, or exploitation was performed.

## Verified source and scope

GitHub metadata and remote HEAD independently identify the current default as `codex/qa-task-14-database-persistence-20261129`, SHA `411da08e8f01cdad86885dc53e18116ee6ef8388`. The accepted Task14 published tree matches the earlier tested local source, including the SQLite fix and reports. This task starts a child branch `codex/qa-task-15-security-review-20261129` from that exact published SHA. The architectural and database baseline remain intact; no new authentication system, external database, business-rule changes, schema or dependencies. Test evidence below is local and applies to the source tested, not the installed VPS.

This review uses defensive source/control analysis, existing standard native regression suite, and four new bounded ordinary-use/privacy/configuration checks. It does not build exploit payloads, conduct targeted attack reproduction, automate offensive workflows, or probe any deployed service. Requested active access-control/OWASP attack scenarios are explicitly **NOT RUN as dedicated tests**; pre-existing regression results are not presented as penetration results. Browse-based certification of actual UI sessions, real TLS, gateway MFA, firewall/logs and deployment credentials remains unavailable and owner-gated.

## Reviewed control architecture

| Area | Source inspected | Defensive control / limit |
| --- | --- | --- |
| Credentials | `auth-schema.ts`, `passwords.ts`, `domain.ts`, `accounts.ts`, `api.ts` | Normalized unique email; salted scrypt, constant-time comparison; credential rows separate from users. Existing password minimum 8, max 128 (bootstrap min 12); no native MFA or comprehensive new password-quality policy proven. |
| Sessions and recovery | `session-config.ts`, `repository.ts`, `accounts.ts`, `authorization.ts` | Server-owned hashed opaque sessions, active identity and expiry checks; cookie attributes; recovery/verification token-purpose, expiry and consumption; revoke on password/authorization changes. |
| Role and object scope | `src/utils/authorization.ts`, action policies, live authorization hydration, module handlers | Five primary roles, supplemental capabilities, explicit ownership/assignment and consent. Closed JSON action allowlist; separate raw upload/download and admin routes require their own controls. |
| API exposure and errors | `api.ts`, `release-http.ts`, `dev.ts`, mounted route modules | Schemas, parameterized DB values, write-request checks, action rate limits, generic error handling, privacy headers and cache policy. Source-specific gaps in header consistency corrected. |
| Frontend and public document | `App.tsx`, `public-seo.ts`, `public-state.ts`, `repository.ts` | React output and explicit data projection; public/private status, locale, private links; public verification metadata minimized. Browser rendering and full output-encoding audit unverified. |
| Upload and private resumes | `media.ts`, `job-seeker-routes.ts`, `job-seekers.ts`, provider/owner media routes | Bounded optimized listing images, private document BLOB, restricted names/format/size, attachment handling, owner and consent checks. Format checks do not certify malware safety. |
| Admin/reporting | central-admin registry/routes, `central-admin.ts`, `src/utils/csv.ts` | Authorized admin-only projections, reviewed private reports, bounded registry query/schema and CSV formatting; audit events. |
| Operations and secrets | `environment.ts`, `storage-paths.ts`, `ops/staging`, `.env.example`, `release-preflight.ts`, `backup-files.ts`, `notifications.ts` | Isolated target guard, disabled testing notifications, encrypted backup and separate recovery, source-defined deployment guards; real environment/secret storage/timer/firewall not verified. |

## Findings and risk register

| ID | Severity | Evidence and status |
| --- | --- | --- |
| S15-01 | Medium (privacy) | Public property verification presentation included internal verifier identity although public UI only needs status, date and explanation. Source-inspected; now minimized consistently with location verification. New ordinary projection regression PASS. FIXED. |
| S15-02 | Low (defense in depth) | Common response security/privacy header policy did not uniformly cover the base API alias/early environment route through Express. Source-inspected; normal API header contract corrected and regression PASS. FIXED. |
| S15-03 | High release blocker | Native administrator MFA is not implemented, as prior release reports explicitly document. No independent evidence of an enforced external MFA/approved compensating control. OPEN; owner/security acceptance required. |
| S15-04 | Medium | Single-factor password length policy needs review against current OWASP authentication guidance, including role-appropriate policy, controlled password-quality checks and migration/UX. Do not invalidate legitimate existing credentials or silently change rules. OPEN. |
| S15-05 | Medium | Registration duplicate-account messaging differs from general login/recovery handling; timing and browser/edge protection not independently assessed. Recommend reviewed generic responses, abuse monitoring and user-support UX; no account-enumeration testing performed. OPEN. |
| S15-06 | High release gate | Actual installed production TLS/cookies, trusted proxy boundaries, backup/secret privacy and live administrative access controls have not been independently verified. OPEN / NOT RUN. |
| S15-07 | Medium | Sensitive business contacts, resume BLOBs, notification links and audit data legitimately persist at rest; retention and operator access controls require documented owner policy and real environment review. OPEN. |
| S15-08 | Medium | Upload format/size checks and safe attachment handling exist; independent malware scanning, storage lifecycle, real external media and full browser acceptance absent. OPEN. |
| S15-09 | High acceptance gate | Browser engine unavailable in prior tasks; active attack tests and complete penetration certification absent. OPEN / NOT RUN as dedicated tests. |

No Critical vulnerability was established in this scope; this is not evidence that none exists. No attack instructions, sensitive tokens, raw private data or exploitation conditions are reproduced in the report.

## OWASP orientation and recommendation sources

Use [OWASP ASVS](https://owasp.org/projects/ASVS) as the requirements framework and [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) for defensive password-strength, generic account-response and MFA recommendations. The current guidance treats longer single-factor passwords and MFA as important controls; this report does not claim ASVS conformance or full OWASP Top Ten testing. Password policy changes and native MFA are separately owner-reviewed implementation work, not a silent QA modification.

See [authentication results](AUTHENTICATION_TEST_RESULTS.md), [RBAC matrix](RBAC_TEST_MATRIX.md), [ownership](OWNERSHIP_ISOLATION_REPORT.md), [OWASP coverage](OWASP_TEST_RESULTS.md), [privacy](PRIVACY_REPORT.md), and [remediation and evidence](SECURITY_REMEDIATION_REPORT.md). **No production release approval while high gates remain open.**
