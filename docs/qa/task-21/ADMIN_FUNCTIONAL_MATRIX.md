# Administration functional matrix

Registry modules are explicitly allowlisted, not arbitrary database tables. Source reviewed `AdminPanelView`, `adminWorkspaces`, registry routes and specialized components. Existing native regression suite executed. Actual menu traversal and registry selection added to isolated CI.

| Registry (25 modules) | Specialized workspace | Native verification |
|---|---|---|
| users | access | Role/activation changes and final active administrator invariant (existing authorization tests); new 1001-row status totals |
| managers | managers | Account creation, assigned hostels, separate role |
| hostels, rooms | properties | Property/room edit and inventory, moderation |
| bookings | bookings, reception, finance | Status/reservation/actual reception, collection and agreement separate |
| rentalOwners, rentals, rentalInquiries | rental-owners, properties, rentals | Account capability, ownership, consent/status, retained inquiries |
| employers, seekers, jobs, applications | providers, access, jobs | Existing provider/employer/seeker and application pipeline, privacy, moderation |
| tourProviders, tours, tourBookings | providers, tours | Provider, capacity, booking/tracking and historical retention |
| serviceProviders, services, serviceRequests, categories | service-providers, services | Provider capability, request lifecycle, category operations, import |
| articles, translations | articles | Article localization and content status |
| reviews, coupons | reviews, coupons | Review moderation and coupons existing lifecycle |
| media, activity | media registry, audit | Protected media cleanup; minimized activity summaries |

Other menu sections: overview, settings, health, cases, operations, reception, finance, profile, demo (staging only). Backup health displays receipts; actual backup/restore is an operational workflow, not arbitrary UI file access. Dedicated job-seeker administration is exposed as account access and profile registry; no fictitious generic profile editor. Generic open-workspace links open the module editor, not a promised individual deep editor route.

Existing native tests compare all 25 projection totals and permissions; the new browser routine actually visited all 37 administrator menu entries and all 25 registry module selectors/responses in [successful isolated CI](https://github.com/liiiiiiiit/hostel2/actions/runs/46488498674). Existing E2E additionally exercises specialized actions; individual fields not independently exercised in this task are covered by inherited module tests rather than claimed new manual QA. Case-navigation context regression passed, together with 432 central-admin layouts.
