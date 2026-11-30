# Dashboard accuracy report

Inputs synthetic only, authorized local API and SQLite read-only comparisons.

| Metric | Evidence |
|---|---|
| Registry counts | Native all 25 projections; CI adds independent direct table counts (19 tables), properties separated by kind (2), manager role (1), distinct provider/legacy grants (2), seven activity tables summed (1) |
| Pending reservations | Real future pending reservation, direct SQL count 1; completed earlier walk-in retained, total bookings 2 |
| Pending moderation | Summary and queue total agree for historical draft/pending fixture; shared fallback now consistent |
| Active/suspended users | 1,001 newly seeded users, same title: 500 active, 501 suspended in status-filtered results; no duplicate across first two 50-row pages, ID tie break |
| Open reports | Actual report creation, count 1 then resolution tested in existing suite |
| Open service requests | Actual new request, registry filter total 1; aggregate total 1 |
| Applications | Registry count, application status projection; inherited workflow/central tests; actual history retained on archive |
| Queue | Summary and health results equal direct SQL grouped outbox counts |
| Financial agreement vs payment | Actual walk-in booking, assigned unit, check-in/out and finance actions. Completed agreed amount equals direct SUM of final booking values; confirmed agreed zero. Property collection 2,000 AMD, settlement 100 AMD; finance summary matches SQL, agreed amount differs from collected amount. Overview wording explicitly distinguishes agreed amounts from collected revenue. |
| Empty sets and concurrency | Empty category search zero; zero confirmed amount; existing empty default fixtures and stale/multi-instance write tests; new category import stale batch and mixed archival |

Only supported summary fields are asserted. Active/suspended, applicant and inquiry statuses are filterable registry statistics, not additional overview widgets. UI summary explicitly displays as-of timestamp and refresh, not live streaming; stable pagination guaranteed on unchanged result set, not a frozen snapshot across concurrent writes. Native QA21 comparisons pass; the independent SQL count checks for all 25 populated registry modules and real browser summary/registry comparisons passed in [Staging isolation CI](https://github.com/liiiiiiiit/hostel2/actions/runs/46488498674).
