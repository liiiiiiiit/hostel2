# Navigation architecture

`adminNavigation.ts` defines stable IDs, independent of translation. `AdminWorkspaceLayout` consumes the existing workspace descriptors. All 37 original routes (including staging-only demo) are retained, with three links into existing registry modules, 40 possible in staging; production never gets demo. The "All records" selector still provides all 25 modules. Distinguish specialized editors (mutations) from central registry (authorized summaries, cases/export/bulk tools).

| Group | Existing tools and direct registry links |
|---|---|
| Dashboard | Overview, recent activity |
| Users & accounts | Users registry, account access/permissions |
| Hostels & accommodation | Properties editor, managers, room types, bookings, reception, property operations |
| Rentals & properties | Rental owners, rental properties registry, rental inquiries editor and registry |
| Recruitment | Employers, job seekers, jobs, applications, combined provider authorization |
| Tours & tourism | Tour providers, tours editor, tour bookings |
| Services | Service providers, services editor, category registry, service requests |
| Content & moderation | Moderation, articles, translations, reviews, media |
| Finance & reports | Finance and settlement tools, coupons; booking report remains in contextual header |
| Support | Notes and content reports; support threads remain in existing reception workspace |
| System management | All records, settings, audit, health and backup receipt, profile, conditional demo |

Navigation search matches translated page or group labels; no results message and clear button. Groups expand/collapse; compact mode retains individually named buttons and accessible search/profile/logout. Local browser preference `yh_admin_navigation_v1` stores only group IDs and compact flag (no private record data). Mobile drawer has Escape, close button, backdrop, Tab boundary handling and focus restoration. Direct navigation from overview/registry reopens the relevant active group. Existing global header supplies actual language, theme and account menu; no duplicated theme state. Trusted `/api/environment` identifies staging/production/testing/development; unknown response is explicitly unknown. Existing staging warning banner remains.

Navigation state is not authorization. Admin route/session controls, server permissions, ownership, and actual API contract remain unchanged.
