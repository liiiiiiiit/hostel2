# Test coverage matrix — Task 13

## Independent baseline

Executed `npm test`: **283 passed, 0 failed, 0 skipped**, 39,356.78 ms. Node v24.22.3, fresh lockfile installation; all tests ran on disposable local/media fixtures or source-only checks. There are 44 matched native test files (25 server, 19 frontend). AST scan found 267 literal `test(...)` calls; loop/template-generated cases explain why the runtime total is larger. Counts below are literal static calls, *not* individual runtime totals or line/branch coverage. Actual behavioral categories are more useful than a fabricated coverage percentage.

| Domain | Behavioral native evidence (PASS) | Static / simulated evidence | Browser / manual gaps |
| --- | --- | --- | --- |
| Home/navigation/locale | navigation and workflow pure units, state cache behavior | startup markup, theme VM, i18n key coverage | Layout, actual keyboard interaction, translation accuracy, touch, real navigation |
| Auth and account | loopback register/login/logout/recovery, scope, persistence and revocation | cookie policy and permission vocabulary | Real account browser session, authorized provider delivery, live admin controls |
| Hostel bookings/reception/finance | real DB transactions, scope, capacity, booking changes, concurrent independent DB clients, finance separation | pricing/occupancy/date units, tracking SSR | End-to-end booking/manager/reception workflows, actual mobile/iPad date picker |
| Rental and owner | real inquiry, ownership/consent, status/version and persistence | schedule helper, locale keys | Full owner / admin / tenant production-style browser flow |
| Recruitment, jobs, seeker, tour | real API/SQL, interview lifecycle, owned job/tour, race/capacity and linked PDF ownership | client HTTP mock, locale checks | Application forms, PDF download, interview screen and provider UI |
| Services/provider | real SQL taxonomy, paginated filters, owner scope, moderation/verification, requests and media | locale keys | Directory and provider UI, service tracking, real maps |
| Guides, reviews, coupons | real article, review, eligibility, publication and coupon rules; independent concurrency | SEO/workflow helper | UI publishing, review forms, coupon display, all locale metadata |
| Central administration / moderation | real SQL projections, search, versioned bulk work, history, reviewed import/export, media and activity | locale keys, CSV unit, scoped state mocks | All 25 views, bulk modal and exports in browser, large data and a11y |
| Backup / media / persistence | actual local encrypted archives, separate restore, local bytes, migrations, independent clients | cloud mock, configuration/template tests | Operator recovery on authorized target, off-host backup, real Blob |
| Notifications / worker | durable outbox and real lease claims; scheduled work/expiry through local DB | mock provider, egress command mocks | Real delivery (approved test recipients), actual VPS scheduler/egress |
| Demo data | real synthetic imports/provenance/rollback in isolated DB | deterministic plans and isolation guard tests | Main admin UI on authorized disposable staging |
| Performance / SEO | isolated SQL/API load and 160 committed writes, asset graph, actual built HTTP assets | SEO metadata checks | Browser rendering/first load, WAN, production metrics |

## Native file inventory

| Test file | Literal cases | Evidence type | Representative assertion(s) |
| --- | ---: | --- | --- |
| `server/api.test.ts` | 54 | Real loopback API + SQLite; mixed preview/mock-provider checks | failed password changes consume the rate limit even when their writes roll back; coupon codes are private to admins while guests can validate and redeem a known code |
| `server/authorization.test.ts` | 11 | Policy vocabulary + real API/SQL integration | permission matrix is active-only, ownership-scoped and every API action has a fail-closed policy; admin role assignment preserves identity/hash, revokes sessions/tokens and audits; stale and self-granted changes fail |
| `server/backups.test.ts` | 4 | Real encrypted DB/media round trip; cloud provider mock | encrypted full backup restores database records and image bytes into a separate target, rejects corruption and never overwrites data; cloud restore writes new object keys and rewrites references with a mock storage provider |
| `server/central-admin.test.ts` | 10 | Real SQL/API; locale/static assertions | all existing module projections and SQL statistics are accurate; pagination, sorting, Unicode and injection are bounded; guests, ordinary accounts and service providers cannot read or mutate central administration |
| `server/database-check.test.ts` | 0 | Real disposable DB + CLI subprocess | Data-driven CLI checks (two fixtures) |
| `server/demo.test.ts` | 10 | Real temporary DB/provenance + deterministic recipe checks | offline plans are deterministic, valid UUIDs and four-language fixtures; dependencies and unsafe AI content are rejected; all demo operations refuse production, remote databases, symlinks, live credentials and unmarked resources |
| `server/domain.test.ts` | 13 | In-memory domain unit tests | fresh stores do not mutate imported seed data; partial or invalid persisted state recovers defaults and drops inactive sessions |
| `server/environment.test.ts` | 10 | Runtime guard, temporary SQLite, template/static and mocked firewall checks | environment identity is explicit and legacy production settings remain compatible; QA branches are local/CI-only and the baseline branch disables hosted deployment |
| `server/http-vps.test.ts` | 1 | Loopback production HTTP test, not live VPS | temporary production HTTP VPS session survives authenticated requests and logout |
| `server/job-seekers.test.ts` | 7 | Real HTTP/SQLite, file BLOB/ownership; locale keys | seeker API: private profile, normalized rows, optimistic concurrency, validation and account identity; linked applications preserve guest tracking, explicit consent, own document/profile snapshots, duplicate and withdrawal rules |
| `server/migrations.test.ts` | 1 | Real temporary migration/rollback | version 1 preserves old properties and private records; rollback retains latest edits and can migrate again |
| `server/moderation.test.ts` | 7 | Real HTTP/SQL visibility, transactions, migration; locale keys | seven-module moderation separates approval/publication, gates API/direct pages/sitemaps and never grants verification; every supported transition is enforced natively; illegal transitions and empty required reasons are rejected |
| `server/notifications.test.ts` | 2 | Real SQLite leasing and mock delivery | an interrupted final notification attempt expires to failed without resending or stealing a live lease; concurrent workers on independent database clients claim a queued notification only once |
| `server/persistence.test.ts` | 11 | Real isolated archives, files, SQL; operator target not live | verified atomic archives contain registered and unregistered media and preserve every recovery value; source media size mismatch, missing files and corruption never produce a verified success |
| `server/provider-migration.test.ts` | 1 | Real migrations / old schema fixture | additive provider migration preserves every existing table row and legacy scrypt credentials |
| `server/qa04-regressions.test.ts` | 8 | Real API/SQL/media regression fixtures | QA04: an overdue checked-in guest retains current-day inventory until actual checkout; QA04: disabling a hostel manager revokes outstanding account recovery tokens before reactivation |
| `server/recruitment.test.ts` | 7 | Real API/SQL lifecycle + locale keys | organization, real drafts, moderation, closure, renewal and scoped publication statistics; account-linked pipeline, private notes, proposed interviews, scoped CV access, outcomes and audit |
| `server/relational.test.ts` | 12 | Real v3 SQLite migration, scoped state, restart/rollback | v3 migration preserves every legacy entity, optional fields, translations and unresolved historical review references; v3 migration accepts empty favorites created automatically on login without losing actual saved places |
| `server/release-readiness.test.ts` | 6 | Mixed headers/config/SEO unit and real API/SQL | production response headers constrain scripts/embedding and protect all API routes without leaking configuration; public SEO data skips expensive inventory while ordinary catalogue availability and public fields remain unchanged |
| `server/rental-owners.test.ts` | 7 | Real API/DB, ownership, image, migration + locale | admin-created and explicitly authorized accounts preserve identity/credentials, coexist with other capabilities and revoke sessions; owner draft/upload/submission/admin publication uses shared rentals; consented inquiries are private and status changes persist |
| `server/service-providers.test.ts` | 8 | Real API/DB, ownership/verification/media + locale | service providers preserve existing identities, require administrator authorization and revoke sessions; shared listing drafts, review, public visibility and provider material edits enforce moderation |
| `server/services.test.ts` | 9 | Real API/SQL taxonomy, requests, backup + locale | services migration adds only taxonomy, preserves every old row, is idempotent and does not resurrect deleted categories; admin CRUD and paginated public filtering honor category activity, city, language, verification, feature and Unicode search |
| `server/session-config.test.ts` | 1 | Pure session config unit | production cookies stay HTTPS-only unless HTTP testing is explicitly configured |
| `server/translator.test.ts` | 1 | Mock translation provider; error semantics | server translation uses a mock provider, validates limits, and never disguises failure as source text |
| `server/vite-preview.test.ts` | 2 | Vite helper/installed-client unit | cloud previews disable sockets with an explicit local override; socket-free preview preserves installed Vite client helpers without initiating its transport |
| `src/components/BookingTrackingView.test.ts` | 2 | Static React render; no interaction | tracking exposes booking tools for pending and terminal statuses, outside the confirmed status badge; rejected and expired reservations expose alternative stays while active reservations do not |
| `src/components/HostelLocationMap.test.ts` | 4 | URL/markup helper; external map not loaded | map links encode the exact stored coordinate in the embed and navigation destination; invalid and nonfinite coordinates never create map or navigation URLs |
| `src/components/InteractiveHostelMap.test.ts` | 4 | URL/markup static render; no browser network | Gyumri bounds and marker preserve its real saved coordinate rather than clamp to Yerevan; selected-hostel map renders the corresponding stored point on an actual basemap |
| `src/components/PropertyLocationMap.test.ts` | 4 | Helper/static render; no browser network | map providers use their respective coordinate order and safely encode multilingual addresses; rental maps in all languages use only public information, with address fallback and optional real pin |
| `src/components/startup.test.ts` | 3 | Server static markup with synthetic window; no hydration | all four languages show the header, homepage and search while initial data is still loading; failed initial loading keeps the homepage and retry available with an offline phrasebook |
| `src/components/theme.test.ts` | 1 | VM sandbox simulated DOM/storage; no browser pixel test | blocked storage still applies system appearance before rendering |
| `src/i18n/translations.test.ts` | 4 | Dictionary nonempty and localization helper | ADMIN_TRANSLATIONS has all required keys in all 4 languages; MANAGER_TRANSLATIONS has all required keys in all 4 languages |
| `src/services/jobSeeker.test.ts` | 2 | Mock HTTP client contract | private seeker client rejects HTML fallback, malformed success payloads and false success envelopes; private seeker client retains same-origin credentials, CSRF header, encoded filename and validates metadata/state |
| `src/services/store.test.ts` | 6 | Mock fetch/revision/queue concurrency | polling during login cannot discard the authenticated state; an older anonymous refresh cannot replace a completed login |
| `src/services/translator.test.ts` | 1 | Offline translation helper / mocked provider failure | offline phrases work without a network; free text does not get replaced by an unrelated substring |
| `src/utils/admin.test.ts` | 4 | Pure utility/workflow tests | admin results apply combined filters, search codes and dates, and sort without mutating state; arrival filters exclude departures and resolved arrival issues even when dates match |
| `src/utils/csv.test.ts` | 2 | Pure utility/workflow tests | CSV preserves quotes, commas, newlines, Unicode and hash characters; CSV neutralizes spreadsheet formulas in untrusted text but keeps numbers |
| `src/utils/dates.test.ts` | 1 | Pure utility/workflow tests | booking defaults use the Yerevan day at UTC midnight boundaries |
| `src/utils/navigation.test.ts` | 4 | Pure utility/workflow tests | navigation preserves searches, detail identifiers and private links on reload; malformed links are unavailable and invalid search inputs cannot crash date controls |
| `src/utils/occupancy.test.ts` | 1 | Pure utility/workflow tests | two dorm guests need two beds; two double-room guests need one room |
| `src/utils/pricing.test.ts` | 11 | Pure utility/workflow tests | calculateNights correctly counts nights excluding checkout day; validateBookingDates enforces checkout strictly after checkin |
| `src/utils/rental-inquiries.test.ts` | 2 | Pure utility/workflow tests | rental schedules reject missing requirements, impossible dates and past visits in Yerevan time; visit input minimum uses Yerevan time through midnight regardless of machine timezone |
| `src/utils/request-id.test.ts` | 2 | Pure utility/workflow tests | booking IDs remain unique UUIDs when randomUUID is unavailable on HTTP; native UUID generation remains preferred when available |
| `src/utils/workflows.test.ts` | 6 | Pure utility/workflow tests | comparison uses eligible room units and rental cleaning fees while exposing unknown utilities separately; public routes preserve search and slugs; crawlable output and sitemap omit private data and nonexistent pages return 404 |

Tests asserting markup, dictionary keys, URL construction, a configured header or template string are genuine narrow unit checks but cannot establish interactions, complete translation, external provider operation or live deployment. Mock fetch tests verify client sequencing and error handling, not a server transaction. Conversely, native HTTP fixtures and migration/backup tests genuinely execute local Express/SQLite and file I/O. Native API tests' local browser-session wording usually means separate cookie contexts in HTTP, not an actual rendered browser.

## Browser scripts and workflows

| Script / package gate | Scope | Task 13 result |
| --- | --- | --- |
| built-client-smoke.mjs (`test:built`) | Actual local production-mode HTML, 12 assets, environment banner/identity | PASS |
| browser-smoke.mjs (`test:browser`) | Main platform browser workflow | BLOCKED: Chromium binary absent |
| responsive-smoke.mjs (`test:responsive`) | Multiple widths and language/theme geometry | BLOCKED: Chromium binary absent |
| ipad-search-smoke.mjs (`test:ipad`) | WebKit iPad emulation and date fields | BLOCKED: WebKit executable absent |
| hero-carousel-smoke.mjs (`test:hero`) | Hero category/CTA, keyboard, enlargement/layout | BLOCKED: Chromium binary absent |
| provider-browser-smoke.mjs (`test:providers`) | Job/tour provider workflows | BLOCKED: Chromium binary absent |
| services-browser-smoke.mjs (`test:services`) | Public directory, admin and service requests | BLOCKED: Chromium binary absent |
| header-layout-smoke.mjs (`test:header`) | Language/direction and desktop/mobile header | BLOCKED: Chromium binary absent |
| platform-qa-smoke.mjs / rbac-browser-smoke.mjs / job-seeker-browser-smoke.mjs / recruitment-browser-smoke.mjs | Feature workflows on isolated runner | NOT RUN independently (browser blocker) |
| moderation-browser-smoke.mjs / rental-owner-browser-smoke.mjs / service-provider-browser-smoke.mjs / central-admin-browser-smoke.mjs | Role/module-specialized browser scenarios | NOT RUN independently (browser blocker) |
| demo-ui-smoke.mjs / staging-smoke.mjs / persistence-smoke.mjs | Disposable managed environment, UI and recovery | NOT RUN independently; managed runner prerequisites absent |
| release-browser-smoke.mjs | Production-mode CSP, locale and SEO browser | NOT RUN independently (browser blocker) |
| release-load.mjs / release-assets.mjs | Actual isolated load and built asset graph | PASS |

CI workflows discovered: `browser-audit.yml`, `staging-isolation.yml`, `persistence-recovery.yml`, `release-readiness.yml`. Historical workflow evidence exists in prior reports and release/evidence; not a replacement for current execution. No current remote CI run was requested or initiated.

## Coverage adequacy and follow-up criteria

- No measured line/branch coverage command is included in package.json; do not equate 283 test cases with 100% coverage.
- Add module-specific acceptance cases for actual UI effect, server response, persistence after reload/restart, expected failure, and resource-scoped outcomes. Reuse existing tests; avoid duplicating fixtures or weakening expected behavior.
- Mandatory browser/device, localization, accessibility, data migration on realistic old fixtures, and external integration acceptance remain open. Test only disposable local resources; owner approval is required before staging changes. No active security probing or deployment traffic should be inferred from the static coverage matrix.
