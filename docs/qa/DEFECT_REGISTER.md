# Defect Register

No product defects have been investigated or verified in this QA program during initialization. Do not interpret an empty register as evidence that the application has no defects.

## Register

| ID | Task | Module | Severity | State | Description | Evidence | Fix / regression | Resolution SHA |
|---|---|---|---|---|---|---|---|---|

## Classification and workflow

- IDs: `QA-001`, `QA-002`, increasing monotonically across tasks; never reuse identifiers.
- Critical: data loss, major integrity failure, or severe security/business interruption risk.
- High: major workflow/control failure or substantial impact.
- Medium: limited workflow failure or significant usability problem.
- Low: minor defect or localized presentation issue.
- States: Reported → Verified → Fixed → Regression verified → Closed. Use Blocked or Deferred with documented reason and owner decision where needed; never silently remove an issue.
- Record expected versus observed behavior, version, environment, affected module, sanitized evidence, impact, safe reproduction description where practical, regression evidence and related commits. Avoid credentials, private records, or harmful operational details in reports.

## Environment blockers (not product defects)

| ID | Description | Status | Resolution |
|---|---|---|---|
| ENV-001 | Local Chromium wrapper exists but underlying executable is absent. | BLOCKED | Provision a browser or verify an isolated CI runner when browser tests are authorized. |
| ENV-002 | Node dependencies and application libSQL binding not installed/validated in checkout. | NOT RUN | Install reproducibly in isolated environment during authorized setup. |
| ENV-003 | VPS access, real-device coverage and staging credentials are not verified. | NOT RUN | Obtain authorized access if required by later tasks; do not bypass controls. |

Cross-reference historical findings rather than marking them verified without current evidence.
