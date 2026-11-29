# TASK 15 — RBAC control matrix

The role/capability vocabulary remains the accepted Task13 matrix (`docs/qa/task-13/PERMISSION_MATRIX.md`) and is independently reconciled with `src/utils/authorization.ts`, `server/action-authorization.ts`, `server/authorization.ts` and the normal owned-dashboard checks. The exported schema/action-policy sets match exactly (112 registered actions). No new role table or privilege rule introduced. Policy metadata is not penetration evidence.

| Identity | Core vocabulary/access | Additional scope | Evidence |
| --- | --- | --- | --- |
| Unauthenticated visitor | No account permissions, explicit public catalogue and eligible guest operations | Private access requires resource-specific receipt or authentication | New ordinary public GET shows empty identity/private booking/inquiry rows; no credentials property |
| Administrator | All ten vocabulary permissions; central admin and moderation | Operator backup external to web actions; MFA missing | New normal admin login; standard native suite; high MFA gate OPEN |
| Traveler | account.self | Own profile, booking, saved places and permitted guest receipt; optional grants | New register/logout/login ordinary checks |
| Hostel manager | account.self, hostels.manage | Assigned hostel(s), operations and finance within business rules | Two independent normal manager sessions; assigned records matched |
| Employer/job provider | account.self, jobs.manage | Own job/recruitment records, eligible consented applications | Two distinct owners on real populated DB; normal dashboard projection matches ownership |
| Job seeker | account.self (not a separate primary role) | Own profile, skills, experience, job/documents and sharing choices | New normal seeker endpoint; existing seeker native suite |
| Tour provider | account.self, tours.manage | Own tours and booking operations | Two distinct provider accounts, routine scoped reads |
| Rental owner | Additional rentals.manage capability | Owner profile, current assignment, explicit inquiry consent | Two authorized identities, ordinary scoped private workspace reads |
| Service provider | Additional services.provide capability | Current listings, business profile and request-consent scope | Two authorized identities, ordinary scoped private workspace reads |

`services.manage`, `platform.admin`, `accounts.assign` and `media.manage` remain admin vocabulary permissions; owner and provider upload routes use separate current-resource scope. Primary roles are admin, hostel_manager, traveler, job_provider, tour_provider. Active identities may retain supported legacy provider capability and additional rental/service grants. A new fixture confirms a single authorized identity can access both its rental-owner and service-provider workspaces with one normal authenticated session; account.self continues to apply. It does not self-grant capabilities. Job seeker is a profile of an active account.

## Policy checks and limits

| Control | Evidence | Result |
| --- | --- | --- |
| Action allowlist has matching policy | Runtime import compare schema/action keys, existing authorization tests | PASS |
| Account-derived active principal | `sessionUser`, `authorizationUser`, `requireLivePermission`; existing native regression | INSPECTED / standard suite PASS |
| Owned dashboard read | New two-owner positive checks and fixture ownership queries | PASS for tested own lists; see ownership report |
| Suspension/reassignment and scope transitions | Current native registration, authorization, owner/provider, recruitment and moderation suite | Standard regression PASS |
| Visibility of UI menu and direct route | Source App.tsx/workspace components and native markup/route tests | INSPECTED; actual browser BLOCKED |
| Cross-account mutation/archive/export/download attacks, modified role/ownership/forged reference | Defensive handler/ownership policy review; no dedicated attempted attack or exploit written | NOT RUN as active testing |

Public listings legitimately visible in more than one account's catalogue are not necessarily a scope violation; private program/dashboard records, owner flags and requests must respect the authorized resource scope. No claim of complete enforcement for every action or production role/session combination.
