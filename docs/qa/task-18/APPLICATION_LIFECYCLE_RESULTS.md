# Application lifecycle — native end-to-end

Commit/environment: `RECRUITMENT_QA_REPORT.md`.

| ID | Scenario | Expected | Actual / regression | Status |
|---|---|---|---|---|
| A18-01 | Guest submits ordinary application with contact matching a registered account | Reference created; not added to that account history | New second QA18 actual guest API and empty registered history; existing `job-seekers.test.ts` linked applications | PASS |
| A18-02 | Registered applicant applies with consented snapshot and original PDF; another applies without PDF | Both valid, optional document; distinct applicants | Actual two registered submissions; 3 rows including guest | PASS |
| A18-03 | Identical request identity retry, separate account duplicate, withdrawal/reapplication | Same receipt for retry, one active application per account/job; permitted reapplication after withdrawal | New exact same reference and SQL count; prior account duplicate/withdraw/reapply and two-instance tests | PASS |
| A18-04 | Invalid contact, missing explicit consent for account, noncurrent listing version, closed/nonpublished/expired job | Invalid or no longer eligible request refused, no false positive row | Existing application schema, previous API/expiry and seeker tests | PASS for executed cases; actual browser version-change race NOT RUN |
| A18-05 | Profile updated after submission | Applicant consent snapshot remains as originally shared | New employer reads original heading after candidate's profile edit; prior snapshot test | PASS |
| A18-06 | Withdraw or revoke application sharing | Profile/document links removed, active proposal cancelled when withdrawing; base history remains | Existing withdrawal/races and new consent revocation | PASS |
| A18-07 | Review statuses: received, reviewing, shortlisted, interview proposed, accepted, rejected, withdrawn | Canonical existing transition rules, optimistic expected state, confirmed outcome only via explicit valid action | Existing `recruitment.test.ts` pipeline and rejection of inappropriate terminal edits; new proposed/cancel path | PASS for covered transitions (not all pair combinations) |
| A18-08 | Close and extend job after 3 applications | Same app history in owner/admin DB; no auto-new applications | New second QA18 case, current job pending, count 3 persisted; existing renewal tests | PASS |
| A18-09 | Receipt and browser reload | UI tracking without disclosing private details | Own reference tracking exercised via native HTTP; browser execution unavailable | PASS native / BLOCKED browser |

Existing transition graph (`src/utils/recruitment.ts`):

| Current | Permitted employer next |
|---|---|
| received | reviewing, shortlisted, interview_scheduled, accepted, declined |
| reviewing | shortlisted, interview_scheduled, accepted, declined |
| shortlisted | reviewing, interview_scheduled, accepted, declined |
| interview_scheduled | reviewing, shortlisted, accepted, declined |
| accepted, declined, withdrawn | terminal |

`interview_scheduled` requires an actual proposed interview and is displayed as Interview proposed, not attendance. Withdrawal is a separate applicant action where allowed, preserving historical base record and permitting another application. The existing accepted-from-received business policy is not changed. Actual hiring/signature/attendance does not follow automatically from a proposal.
