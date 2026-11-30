# TASK 18 — Recruitment ecosystem QA

## Evidence identity

- GitHub default verified at start: `codex/qa-task-17-rental-marketplace-20261129`, `0add0dbebfcbf611de1c0b0ff9e762b27338a3f3` (`git ls-remote --symref origin HEAD` and repository metadata). Local Task17 tree matched the published tree.
- Dedicated child: `codex/qa-task-18-recruitment-20261130`. Tested code commit: `a05d357491a20e4b30d2a0997d43d4fe0ea2752b`. Documentation commit follows it. All previous QA work is retained.
- Node 24.22.3; existing installed dependencies; real local Express APIs, SQLite/libSQL transactions and fresh temporary files. Synthetic `.example.test` identities, generated credentials, harmless generated PDFs; notification delivery disabled for module-specific fixtures, external mock dependencies in existing tests disclosed in the gate ledger. No real customer data, public target test, staging modification, merge or deployment.
- PASS = executed and met expectation. FAIL = executed assertion failed. BLOCKED = environment prerequisite missing. INSPECTED = source review only. NOT RUN = unexecuted. A native HTTP test does not prove browser rendering.

## Existing implementation retained

| Layer | Source and tables |
|---|---|
| Public discovery/application/receipt | `src/views/JobsView.tsx`, `src/components/JobApplications.tsx`, `ReferenceTracker.tsx`, `src/views/HomeView.tsx`, `src/services/store.ts` |
| Employer and administrator | `src/views/RecruitmentView.tsx`, `AdminPanelView.tsx`, `src/components/ProviderAccounts.tsx`, `ModerationCenter.tsx` |
| Job seeker | `src/views/JobSeekerView.tsx`, `src/services/jobSeeker.ts`, `src/i18n/jobSeeker.ts`, `src/types/jobSeeker.ts` |
| Application and job logic | `server/job-postings.ts`, `job-applications.ts`, `recruitment.ts`, `recruitment-storage.ts`, `moderation.ts`, `moderation-storage.ts` |
| Authorization and private documents | `server/authorization.ts`, `provider-accounts.ts`, `job-seekers.ts`, `job-seeker-routes.ts`, `api.ts`, `repository.ts` |
| DB | `job_postings`, `job_applications`, `provider_accounts`, `employer_organizations`, `recruitment_jobs`, `recruitment_applications`, `recruitment_interviews`, `recruitment_events`, `account_job_applications`, `saved_jobs`, `job_seeker_profiles`, `job_seeker_skills`, `job_seeker_languages`, `job_seeker_experience`, `job_seeker_education`, `job_seeker_documents`, `content_moderation`, `moderation_events` |

## Functional traceability

| ID | Scope and preconditions | Expected | Actual and reference | Status |
|---|---|---|---|---|
| T18-01 | Admin-created two employer accounts; normal applicant registration | Existing account/capability model reused | New real employer/seeker lifecycle plus existing provider/account tests | PASS |
| T18-02 | Draft, pending, approved-only, public, changes requested, rejected, closed, suspended, archived, expired | Correct central moderation, availability and dashboard projection | New moderation case plus existing organization/expiration/moderation tests; D18-01 reproduced and fixed | PASS |
| T18-03 | Ordinary job seekers save private profiles, skills, languages, experience, education, desired salary, preference | Normalized private saved data, revision controls | New profile case + existing seeker profile validation and concurrency | PASS |
| T18-04 | Guest, linked application, optional profile/CV; same-email guest remains guest | Consent and identity explicit; keyed retry returns same receipt | New HTTP regression and existing `job-seekers.test.ts` | PASS |
| T18-05 | Upload harmless original PDF, replace via new upload, remove old attachment; employer reads permitted PDF | Exact bytes; replacement remains unshared unless chosen explicitly | New authenticated lifecycle verifies byte equality, preserved prior profile snapshot, removed old attachment, replacement retained | PASS |
| T18-06 | Interview proposal, reschedule, cancellation, completion and final decision | One active proposal; no invented confirmation or automatic hiring | New reschedule/cancel assertions + existing pipeline, races and completion cases | PASS |
| T18-07 | Owner A and B normal scoped dashboard reads; admin scoped read; closing and renewing job after applications | Correct ownership and counts; history remains | New fixture confirms 3 vs 0 applications, correct respective jobs and admin count, actual DB=3 retained | PASS |
| T18-08 | Search and filtering/pagination | Unicode matches, correct current statuses and result totals | Existing Unicode search 13 records, 10+3 pages; new archived filter and pending statistics | PASS (HTTP) |
| T18-09 | Private profile and CV consent/removal/withdrawal/suspension | Current consent and live account constraints enforced; not exposed to public users | Existing module regressions and normal consented/revoked metadata reads | PASS (native; visual BLOCKED) |
| T18-10 | Actual web UI, mobile layouts, network rendering, keyboard and cross-language use | Correct end-to-end browser behavior | Browser binaries unavailable; CI-specific browser regression implemented but not executed here | BLOCKED |

## Defect register

| ID | Severity / reproduced behavior | Root cause | Corrective change and evidence |
|---|---|---|---|
| D18-01 | **Medium**. Use actual admin moderation actions for a synthetic job: approval-only not publicly visible, yet employer publication field says `approved` (display label Published); changes-requested, suspended and archived become `pending`, falsely counted as pending review. Archived filter unavailable. | `readJobs` derives presentation solely from legacy four-state recruitment field, although central `content_moderation` differentiates approval, publication and sanctions. | One projection derives these additional management labels from canonical moderation status, preserving other categories. `recruitmentQuery` and four-language dashboard filters use those states; editing approval-only no longer defaults to Published. New HTTP regression red→green, archive preserves applications. Browser regression prepared for isolated CI, visual BLOCKED. No schema, business-transition or authorization changes. |
| R18-01 | **High release-validation blocker**. No real browser execution. | Missing Chromium/WebKit executables. | Run actual local/CI E2E and responsive/iPad before release; not a verified product failure. |
| R18-02 | Capability limitation. Employer can close/renew and admin central moderation archives; no separate owner archive lifecycle is introduced. Guest application tracking is not an automatic account attachment. | Existing business design. | Report, do not add unrelated features. User-approved new policy would require a separate task. |

### Original evidence (sanitized)

Before correction, focused new tests: 2 total; 1 pass (resume/interview lifecycle), 1 fail (moderation projection), exit 1. Actual/expected pairs:

| Admin moderation status | Actual publication / pending count | Expected |
|---|---|---|
| approved | approved / 0 | approved_unpublished / 0 |
| published | approved / 0 | approved / 0 |
| changes_requested | pending / 1 | changes_requested / 0 |
| suspended | pending / 1 | suspended / 0 |
| archived | pending / 1 | archived / 0 |

After correction, unchanged focused expected results pass (2/2). Full native regression 300/300, no fail/skip/cancel/todo. Integrity `ok`, foreign-key violations zero. Original approved-only content already remained hidden publicly; this was a management projection/workflow defect, not proof of a publication bypass.

Companions: [employers](EMPLOYER_DASHBOARD_RESULTS.md), [seekers](JOB_SEEKER_RESULTS.md), [applications](APPLICATION_LIFECYCLE_RESULTS.md), [resume privacy](RESUME_PRIVACY_REPORT.md), [interviews](INTERVIEW_WORKFLOW_RESULTS.md), [execution ledger](RECRUITMENT_E2E_RESULTS.md).
