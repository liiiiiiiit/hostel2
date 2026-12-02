# Defensive security acceptance

Inherited [Task15 review](../task-15/SECURITY_AUDIT.md) and [remediation](../task-15/SECURITY_REMEDIATION_REPORT.md). Actual ordinary workflow, server-side permission checks and private projection assertions, no offensive exploitation or live penetration tests. Source corrections retained: public reviewer detail minimized, common API header/noindex, separate cookie/environment target, ownership boundaries, customer consent and private media/resume routes. Native 329/329 independently includes authorization, session, role, notification, privacy and DB invariants. CI 10 isolation checks; explicit hosted-preview deny for QA23/24 and QA prefix runtime guard. Dependency audit current local zero, Task23 `cross-spawn`/`ws` updated lock preserved. No generic assertion that all vulnerabilities are impossible.

| Gate | Result |
|---|---|
| Ordinary account login, grant, second admin, separate provider sessions, protected tracking | Large real HTTP PASS |
| Multi-capability, suspension, last active admin, provider scope and consent | Native defensive regressions pass; existing real staging role/lifecycle workflow in CI |
| Private docs, contact/share controls | Native module suite and existing UI workflow; no real customer records |
| Local dependency audit | 0 advisory vulnerabilities; audit is not a full security review |
| Production identity, demo prohibition | Isolation tests pass; actual `release:check` against isolated testing rejects with exit 2 |
| Administrator MFA or independently verified compensating control | BLOCKED HIGH production gate; native MFA absent, no external control assumed |
| Actual VPS TLS/certs, file and secret ownership, firewall, backup custody and live access lifecycle | BLOCKED HIGH production gate |
| Independent authorized security review, retention/malware/monitoring policy | Not completed; owner decision/evidence needed |

No live secret or private customer data printed. No production approval. See [known limitations](KNOWN_LIMITATIONS.md) and [owner checklist](FINAL_OWNER_CHECKLIST_FA.md).
