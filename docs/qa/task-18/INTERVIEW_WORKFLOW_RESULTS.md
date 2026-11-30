# Interview workflow

Commit/environment: `RECRUITMENT_QA_REPORT.md`. All actual operations local and synthetic.

| ID | Execution | Expected | Actual / evidence | Status |
|---|---|---|---|---|
| W18-01 | Employer reviews applicant, creates future phone/video proposal | One proposed record; candidate status interview proposed, not accepted | Existing pipeline + new ordinary phone proposal | PASS |
| W18-02 | Reschedule existing proposal using current previous ID and previous state | Old proposal cancelled; exactly one new proposed | New actual `scheduleRecruitmentInterview` twice with valid revision; previous ID cancelled and one active proposal | PASS |
| W18-03 | Cancel proposal using valid action | Status returns to reviewing, no attendance/hiring | New actual finish action and applicant history | PASS |
| W18-04 | Finish before start; use controlled historical fixture for completion | Reject premature completion; explicit completion changes only interview and reviewing status | Existing `account-linked pipeline` tests future refusal then controlled historical starts_at fixture to exercise completed state. No real calendar wait/time alteration to actual VPS | PASS |
| W18-05 | Two concurrent proposals with same prior ID, stale note version, withdrawal | Exactly one active; stale requests fail; cancellation on withdrawal | Existing `interview races` case, actual Promise.all, SQL single proposed | PASS native; multiple browser sessions BLOCKED |
| W18-06 | Explicit accepted outcome after completed interview; terminal invalid change | Accepted only due explicit allowed action, complete interview retained | Existing pipeline test; status and events asserted by HTTP | PASS |
| W18-07 | Private coordination and staff notes, audit | Proper owner-seeker projections, no internal note in public or seeker response | Existing private note audit and ordinary new reads | PASS native |
| W18-08 | User timezone rendering, proposed text and operation UI in four languages | Proposal not confused with confirmed attendance or hiring | Source uses localized Interview proposed and proposal notice; actual browser blocked | INSPECTED / BLOCKED |

Authoritative model: `recruitment_interviews` stores `proposed`, `cancelled`, `completed` only, with a unique active-proposal constraint. A replacement creates a new proposal and records the earlier cancellation and audit event, rather than overwriting history. Completion and cancellation require explicit operations. Candidate confirmation/automatic attendance and contract creation are not implemented business operations; no claim of either.
