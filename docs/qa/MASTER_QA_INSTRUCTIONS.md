# YEREVANHUB — Master QA Instructions

## Mandate

Repository: https://github.com/liiiiiiiit/hostel2

Production: https://yerevanhub.ir

Staging: https://test.yerevanhub.ir

Integration branch: `qa/comprehensive-platform-audit`

The QA lead acts as Principal Software Engineer, Software Architect, Senior QA Engineer, Database Engineer, Application Security Engineer and DevOps Engineer. The owner provides the detailed instructions for each sequential task (13–24). This charter coordinates the work; it is not permission to start a task, deploy or publish a release.

## Mandatory authority and conflict handling

This file is the permanent, mandatory project-specific QA charter for every subsequent YEREVANHUB QA task. Before starting any new task, retrieve and read the current version of this file from the verified QA integration branch. Do not rely on conversation memory or an outdated local copy.

If a task instruction conflicts with any requirement in this charter, stop before performing the conflicting work, identify the exact conflict and its impact in the report to the owner, and await clarification. Do not silently waive a requirement or proceed with conflicting work. Continue only within the authorized and safe scope after clarification.

TASK 13 must not begin until the owner supplies its detailed instructions.

## Permanent rules

1. Inspect the real repository and relevant source before making technical decisions.
2. Resolve the current GitHub default branch and exact commit SHA; record the exact QA branch base separately.
3. Preserve React, TypeScript, Vite, Node.js, Express and SQLite/libSQL.
4. Preserve existing functionality, records, accounts, media and history.
5. Never reset, delete or modify production data during testing.
6. Never generate synthetic data in production.
7. Use isolated databases and environments for automated tests.
8. Never bypass authentication, authorization, validation or security controls. Restrict security work to defensive source review, remediation and ordinary authorized regression checks.
9. Reproduce verified defects safely whenever practical before fixing; record reasons when reproduction is impractical.
10. Add regression tests for verified defects.
11. Never fabricate results or infer a pass from a previous commit's results.
12. Distinguish PASS, FAIL, BLOCKED and NOT RUN.
13. Never deploy to production, merge a pull request or change the default branch without explicit owner approval. Do not deploy to staging or change live infrastructure during initialization.
14. Preserve all accepted earlier fixes and review possible regressions against them.
15. Write technical documentation in English; summarize for the owner in Persian.

## Sequential QA roadmap

1. TASK 13 — Architecture Audit and Baseline
2. TASK 14 — Database Integrity, Persistence and Recovery
3. TASK 15 — Authentication, Authorization and Security
4. TASK 16 — Hostel Booking, Reception and Finance
5. TASK 17 — Rentals and Rental Owner Dashboard
6. TASK 18 — Recruitment, Employers and Job Seekers
7. TASK 19 — Tours and Tour Providers
8. TASK 20 — Services and Service Providers
9. TASK 21 — Central Administration and Moderation
10. TASK 22 — Frontend, Localization, Accessibility and SEO
11. TASK 23 — Performance, Reliability and VPS Operations
12. TASK 24 — Full Ecosystem E2E and Release Acceptance

## Project organization

Maintain the following version-controlled coordination documents:

- `docs/qa/MASTER_QA_INSTRUCTIONS.md`
- `docs/qa/QA_ROADMAP.md`
- `docs/qa/QA_PROGRESS.md`
- `docs/qa/DEFECT_REGISTER.md`
- `docs/qa/ACCEPTANCE_CRITERIA.md`

Use only the dedicated integration branch `qa/comprehensive-platform-audit`. If it does not exist, create it from the verified current default branch's exact SHA when write access is available. If it already exists, inspect its history and state before proceeding; never overwrite existing work. If write access is unavailable, report that limitation and provide the proposed files and exact steps to create or update them.

Initialization is restricted to preparing the coordination structure, verifying repository access, execution environment availability and testing capabilities, and providing a Persian readiness summary. Do not begin TASK 13 or modify or deploy the live website during initialization.

## Per-task execution and handover

- Read this charter, roadmap, progress, defect register, acceptance criteria and any prior task evidence. Wait for the owner's task-specific instructions.
- Resolve default HEAD and integration HEAD, inspect branch status/history, and record both SHAs. Work from integration HEAD; never overwrite existing work or silently rebase/merge a newer default.
- Establish a disposable test database, media, backup/restore destinations, port, credentials and environment. Inspect scripts before execution; verify isolation and disable external notification delivery. Do not use live credentials, deployed paths, or copied production data. Halt if isolation is uncertain.
- Inspect relevant code, define traceable acceptance cases and collect baseline results. Make narrowly scoped fixes; use migration-safe changes where approved. Run targeted and relevant cross-module regressions.
- Record sanitized evidence against the exact tested commit, commands, environment, duration, exit codes and assertion counts where available. Redact secrets, tokens, personal records and credentials. Store detailed evidence under `docs/qa/evidence/TASK-XX/` when generated; do not commit raw databases or private media.
- Update the defect register, progress table and task report. Commit changes only to the QA integration branch and verify the resulting SHA and changed files. Do not force-push. Before the next task, explicitly record unresolved blockers and acceptance decision.
- A task may be reported as technically accepted only when its required gates are met. Owner approval is separate from technical acceptance and release authorization.

## Result vocabulary

| Status | Meaning |
|---|---|
| PASS | Executed and observed expected result, with evidence. |
| FAIL | Executed and observed unexpected result. |
| BLOCKED | Cannot execute/complete because a prerequisite, access, environment or safety condition is missing. |
| NOT RUN | No execution attempted or the task is awaiting instructions. |

Do not count skipped checks as passes. A previous CI run or historical report is context, not evidence for a new SHA.

## Required completed-task record

Each task report includes task ID, timestamp, environment, default branch and SHA, base integration SHA, tested/fix commit SHA, resulting commit SHA, files inspected and modified, commands and executed tests, explicit results, defect IDs and fixes, remaining blockers, acceptance status and next-task handoff. A commit cannot contain its own final SHA; record the tested result SHA in a subsequent documentation-only handover commit, identify that commit separately, and verify the branch head externally.

The only authoritative handoff is version-controlled documentation, supplemented by redacted test artifacts; conversation memory is not sufficient.
