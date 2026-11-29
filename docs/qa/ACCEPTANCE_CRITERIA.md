# Program-wide Acceptance Criteria

These are minimum gates. Detailed owner instructions establish the specific mandatory cases for each task; do not reduce or waive a gate implicitly.

## Initialization gate

- [x] Current default branch and exact SHA verified.
- [x] Dedicated QA branch created from the verified SHA without overwriting prior work and remote ref verified.
- [x] Five coordination documents version-controlled.
- [x] Testing capabilities checked and limitations accurately recorded.
- [x] No application testing, production/staging changes, merges or deployment initiated.

## Every task gate

- Exact source and environment identified; scope and acceptance cases mapped to the task.
- Existing behavior and data protected; disposable test resources and external-delivery isolation verified before application tests.
- Baseline findings recorded and fixes limited to verified, in-scope problems.
- Required tests executed with real evidence; failures, blockers and unrun checks explicitly recorded.
- Each verified fix has regression coverage or a documented, owner-reviewed reason coverage is blocked.
- Relevant previous accepted regressions rechecked; no unrelated rollback, stack migration, data destruction or authorization bypass.
- Defect register, progress, report, tested SHA and resulting SHA committed and handoff verified.
- Technical acceptance PASS only when all mandatory criteria PASS; acceptance FAIL if a required criterion fails; BLOCKED if a prerequisite prevents completion; NOT RUN if work is not begun. A documented exception requires explicit owner decision and does not transform an unexecuted check into PASS.

## Final release acceptance (TASK 24)

- Traceable acceptance of all 12 tasks, cross-module E2E and critical workflow regressions.
- No unresolved critical/high defects or failed mandatory checks. Remaining lower risks and any exceptions are documented for the owner.
- Verified database migration compatibility, backup/restore evidence and persistence in isolated resources.
- Verified normal authorized role and ownership boundaries, privacy, and defensive security review closure.
- Verified four-language functional behavior, responsive desktop/mobile/tablet layouts, accessibility and SEO expectations.
- Performance and reliability measured in stated isolated conditions; distinguish actual VPS/real-device evidence from simulations and CI.
- Release candidate matches exact tested SHA, including evidence; deployment and rollback plan reviewed, data preservation explicit.
- Separate explicit owner approval required before any production deployment, merge or default branch change. A technical PASS never authorizes release by itself.

## Evidence format

| Field | Requirement |
|---|---|
| Case ID | Task-specific stable identifier and requirement reference. |
| Environment | Exact isolated runner, resource scope and dependency/runtime versions. |
| Version | Tested commit, test fixture version and relevant configuration (redacted). |
| Execution | Command or manual actions, expected/observed result, timestamp, exit code and assertion counts as applicable. |
| Status | PASS, FAIL, BLOCKED or NOT RUN; evidence path or reason. |
| Decision | Acceptance rationale, defect IDs, residual risks and owner approval when required. |
