# TASK 15 — Privacy, retention and data minimization

All inspection is of source code and synthetic local fixtures. No private production customer record, real response body, resume, credential, session token, receipt, log line or export is included. The new tests check ordinary access and expected data projections with synthetic data. They do not test attacks or attempt to retrieve another user's private records.

| Data / location | Expected privacy rule and control inspected | Evidence / classification |
| --- | --- | --- |
| Password verifiers | Separate `user_credentials` table, not frontend state; scrypt and independent salts | New unit checks PASS. Guest state lacks a credentials field; historical standard regression covers scoped state. |
| Session token | Opaque cookie, persisted hash, HttpOnly/SameSite, production Secure policy | New normal HTTP cookie-policy checks PASS; browser/site TLS NOT RUN. |
| Booking/rental tracking and contact | `repository.ts`, `public-state.ts` scope connected to authenticated actor, permitted assignment or receipt. Internal booking metadata filtered. | Guest GET empty bookings and rental inquiry arrays PASS; owner dashboards match assigned data; complete unauthorized receipt checks NOT RUN. |
| Hostel entry code and private rental address | Public projection distinguishes eligible authorized booking/manager data and internal addresses/notes from public listing. | Source inspected, existing standard privacy/booking suite PASS; actual public deployment not inspected. |
| Verification reviewer identity | Public business verification status/date/explanation intended; internal actor identity not needed | S15-01 corrected public projection; new ordinary markup-model assertion confirms internal reviewer identity absent and administrative record unchanged. |
| Job applications, private resumes and employer notes | Own account/profile scope, current owned posting, explicit share/withdrawal, dedicated attachment route and no-store; private records separate from public listing | Source and standard seeker/recruitment tests; ordinary employer lists match owned data, new seeker profile endpoint PASS. No cross-account resume access attempts. |
| Rental/service inquiry consent | Current assignment and request-specific consent checked by owner workspace; internal tracking/admin notes withheld in returned owner projection where applicable | Source-inspected and ordinary private workspace reads matched ownership. Existing consent/reassignment lifecycle regression PASS. |
| Internal admin reports/exports | `platform.admin` and reviewed/private report input, redacted central register and CSV formatting | Source and ordinary native admin suite; no unauthorized export or active privacy probes. |
| HTML/browser storage | Published public projections, role hints are not source of truth. Active browser stores only legitimate preferences and anonymous favorites; API store memory cache and HttpOnly cookies for credentials. | STATIC; real DOM storage, tab/device and browser screenshot acceptance BLOCKED. |
| Logs and errors | Generic provider errors, action error handling, avoid credential output in source; new harness captures only aggregate results | Source-inspected; deployed web/proxy/log rotation not reviewed. |
| Backups and at-rest data | Durable SQL contains necessary private contact, BLOB, token/outbox and historical audit data; encrypted verified backup/restore with separate key/target | Task14 actual local full recovery evidence. Actual live operator access/retention, media, backup and key management NOT RUN. |

## Remaining privacy risks and recommendations

- Some booking/notification/customer/resume data must be retained to operate legitimate workflows. Adopt reviewed retention/deletion schedules, operator access minimization, backup-key separation and resume consent/withdrawal processes. Audit recovery media and historical receipts; do not reset or purge records during a QA task.
- Verification notes are intentionally shown to users. Operational guidance should prohibit private staff/contact or credential content in public descriptions, notes and listing imagery. The fixed projection preserves existing public explanation and administrator data.
- Native administrator MFA or a verified compensating gateway remains a release gate. Actual deployment logs, external media access, browser storage and private document retention should be assessed defensively with owner approval.

No claim that all private information is inaccessible through every possible request. Actual privacy acceptance outside the executed normal scoped checks is still incomplete.
