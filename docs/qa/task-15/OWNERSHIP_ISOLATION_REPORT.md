# TASK 15 — Ownership isolation (defensive positive-use verification)

The new `server/task15-defensive.test.ts` generated a complete synthetic ecosystem using the established DemoManager in a newly created private testing root. No deployment account, endpoint, external credential, public attack payload or forged identifier supplied. The existing seed creates independent real relational assignments for each provider category. Routine own-dashboard API reads use real login, session cookie and persisted SQL ownership. Fixture credentials are private temporary data and never printed.

## Executed results

For each provider category the test selects two independently assigned fixture accounts, logs in through the actual application, opens the ordinary personal workspace, compares the returned owned records and related requests against the database's authoritative ownership association, and verifies the two sets of owned resources are disjoint. Normal public catalogue records are excluded from the private capability/owned projection; no request is constructed for a different owner's private identifier.

| Case | Provider category | Independent owners | Owned records matched across two owners | Result |
| --- | --- | ---: | ---: | --- |
| O15-01 | Hostel manager | 2 | 4 | PASS |
| O15-02 | Employer/job provider | 2 | 4 | PASS |
| O15-03 | Tour provider | 2 | 4 | PASS |
| O15-04 | Rental owner | 2 | 4 | PASS |
| O15-05 | Service provider | 2 | 16 | PASS |
| O15-06 | One identity with rental and service grants, and account.self | 1 pre-existing dual-granted identity | Both own private workspace profiles and seeker profile resolve | PASS |
| O15-07 | Fixture FK consistency | Isolated DB | Zero FK violations | PASS |

This establishes normal read-scope behavior for all five categories on real existing API/DB. It is not a proof of every cross-account write, archive/export/download path, forged identifier, or complete authorization attack resistance. Existing standard tests cover scoped business rules, ownership and consent transitions; their unchanged full-suite result is recorded separately, with no attack payloads or new offensive tests.

## Source mapping / ownership rules

| Category | Ownership authority | Private scope reviewed |
| --- | --- | --- |
| Hostels | `manager_properties`, property assignment | `repository.ts`, `domain.ts`, operations: own assigned hostels and booking/finance/special operations |
| Recruitment | Job-posting owner, employer org, linked application consent | `job-postings.ts`, `job-applications.ts`, recruitment, job seeker routes: own posting and application records, private document scope |
| Tours | Tour listing owner and booking association | `tours.ts`, `tour-bookings.ts`: own listing lifecycle and owned booking view |
| Rentals | `rental_owner_accounts`, current property assignment and inquiry consent | `rental-owners.ts`, `rental-owner-routes.ts`, storage: active owner and own listing/consented inquiry/media |
| Services | `service_provider_accounts`, service owner and request-specific consent | `service-providers.ts`, storage, routes: active provider, current assignment, consent, verification separated |
| Admin | Server-derived `platform.admin`/`accounts.assign` | Central registry and reviewed export, import and moderation actions; ordinary providers have no admin reporting grant |

## Remaining dedicated tests

The requested direct access-control attack experiments, cross-owner request tampering, attempts to retrieve other parties' private assets, and unauthorized export/mutation/archival reproduction are **NOT RUN**. They are not needed to report the observed normal ownership projection or static defensive controls. No claim of end-to-end security/penetration certification. Owner approval is required before any deployment-side review; real browser workflow is separately blocked by missing binaries. Retain existing safe regressions and perform future defensive code review of every sensitive operation before release.
