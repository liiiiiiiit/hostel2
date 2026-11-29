# QA Roadmap — Tasks 13–24

All tasks are sequential and awaiting detailed owner instructions. Descriptions below are proposed scope and coordination checkpoints, not executed results or substitutes for the task-specific acceptance criteria.

| Task | Title | Planned deliverable |
|---|---|---|
| 13 | Architecture Audit and Baseline | Verified architecture map, dependency and route/module inventory, existing test inventory, reproducible baseline and gaps. |
| 14 | Database Integrity, Persistence and Recovery | Schema and migration compatibility, relational integrity, isolated backup/restore and restart verification. |
| 15 | Authentication, Authorization and Security | Defensive review of auth/session/role/ownership controls, input validation, protected data, dependency and configuration hygiene; authorized regression checks. |
| 16 | Hostel Booking, Reception and Finance | Reservation lifecycle, availability, room/guest records, reception workflows and applicable financial calculations. |
| 17 | Rentals and Rental Owner Dashboard | Owner lifecycle, listings, media, approvals, inquiries, ownership and persistence. |
| 18 | Recruitment, Employers and Job Seekers | Job postings, approval, applications, candidate/employer workflows and privacy. |
| 19 | Tours and Tour Providers | Provider management, approval, bookings, capacity, cancellations and persistence. |
| 20 | Services and Service Providers | Provider listings, categories, media, moderation, requests, status and ownership. |
| 21 | Central Administration and Moderation | Admin coverage, moderation workflows, search, pagination, audit history and role boundaries. |
| 22 | Frontend, Localization, Accessibility and SEO | Four languages, RTL/LTR, responsive layouts, keyboard/accessibility, public metadata and indexing rules. |
| 23 | Performance, Reliability and VPS Operations | Isolated measurements, resource/SQLite behavior, failure handling, documented operational readiness and recovery. |
| 24 | Full Ecosystem E2E and Release Acceptance | End-to-end integration of accepted workflows, full regression, outstanding risks and owner-gated go/no-go report. |

## Stage gates

- Tasks 13–15: establish the verified baseline, data integrity and defensive control foundations.
- Tasks 16–21: verify individual business modules and their shared data/role interactions.
- Tasks 22–23: verify cross-cutting UX and operational qualities.
- Task 24: consolidate evidence, regressions and acceptance. No automatic approval or production release.

Consult [QA_PROGRESS.md](QA_PROGRESS.md) for actual status, [DEFECT_REGISTER.md](DEFECT_REGISTER.md) for tracked findings, and [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md) for program-wide gates. Advance only after the current task handover and explicit next-task instructions; carry blockers forward transparently.
