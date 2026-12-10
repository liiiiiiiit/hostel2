# Task 27 code audit

The baseline is GitHub's default branch `codex/task-26-marketing-promotions-campaigns` at `45a06378a412170f9fb85dd19199bbd35775a2ee`. The cleanup branch is `codex/task-27-safe-code-cleanup`. The baseline and cleanup were tested in separate worktrees.

## Reachability and contracts

| Area | Entry points and checks | Outcome |
| --- | --- | --- |
| React, navigation and localization | `index.html`, `src/main.tsx`, `src/App.tsx`, lazy view imports, `src/utils/navigation.ts`, `src/utils/public-routes.ts`, `src/services/store.ts`, CSS, translation readers and public assets | Traced public, account and tracking entries. Pruned the unreferenced admin overview and verified its translations and selectors against remaining consumers. |
| API and middleware | `server/dev.ts`, `server/api.ts`, `server/*-routes.ts`, `server/demo/routes.ts`, `api/app.ts`, Express registrations and Vercel rewrites | Preserved API contracts, including query-mode operations, old URLs, policy enforcement, static SEO and media handling. |
| Storage and migration | `server/database.ts`, `server/repository.ts`, `server/domain.ts`, relational schema, migration, recovery and write queue modules | Removed the standalone filesystem JSON prototype. The separate SQLite migration snapshots, worker and recovery paths stay versioned. |
| Build and authoring | Root and API tsconfigs, `vite.config.ts`, package scripts, Tailwind sources, env example, module resolution, hosted preview | Retained CSS pipeline and hosted compatibility. Removed two direct dependency declarations and tracked temporary editor images. |
| Operations and QA | `ops/`, systemd services/timers, `.github/workflows/`, `scripts/`, test and fixture entry points, backups/restore | Preserved executable operational code. Read GitHub workflow triggers and added a Vercel filter for Task 27 before publishing. |
| Documentation | Root Markdown, `docs/qa/`, `docs/admin/`, `docs/admin-redesign/`, `docs/marketing/`, `docs/release/` | Preserved operational runbooks, historical findings, screenshots and release evidence. The README links to the cleanup reports. |

The root TypeScript compiler was also run with `--noUnusedLocals --noUnusedParameters` as a temporary diagnostic. Both root and API configs were covered by the normal lint command. Module searches included import paths with and without extensions, dynamic imports, aliases, filenames, entry-point registration, operational scripts and historical documentation. An absent inbound edge on its own was insufficient evidence for deletion. The TypeScript AST graph resolved 1,826 value/side-effect imports, 279 explicit type imports or import types, 84 literal dynamic imports and eight re-exports as syntax observations across 328 tracked JS/TS files. Of these files, 325 were reachable from web/API/worker/operational/test roots. The remaining three were the two removed modules and `src/vite-env.d.ts`, an ambient declaration included by TypeScript. The two stylesheet imports are Vite inputs and were checked separately. See [candidate decisions](DEAD_CODE_REGISTER.md) and [limits of the audit](KNOWN_LIMITATIONS.md).

## Route and feature inventory

`src/utils/public-routes.ts` defines 13 localized index/list/information routes and four localized detail templates. Count route templates once across fa, en, ru and hy. Two legacy service URL shapes redirect to Persian. Add the root, SEO and static-asset handlers when inventorying web-server routes. `src/utils/navigation.ts` also dispatches eight account/workspace destinations (admin, manager, account, employer, tour organizer, job seeker, service provider and rental owner), three receipt-tracking destinations, email-verification or password-reset token flows, and locally available saved places. Several public views also accept hash URLs.

`createApi()` in the development configuration registers 45 route-method handlers when array paths are expanded. There are 41 distinct explicit method/path pairs. Count excludes the conditional staging demo dispatcher, unregistered HTTP verbs, implicit HEAD, the SEO/static server layer and Vercel rewrites. Media upload/deletion, preview, worker dispatch, and action-envelope calls can share the same method/path. The HTTP count therefore does not represent the number of operations. The method/path list below was obtained by inspecting the Express router stack without sending requests or opening a database.


## Functional surfaces

- Public marketplace and content include home and hero, hostels and rooms, availability and booking, rentals and inquiries, jobs and applications, tours and reservations, services and requests, articles and guides, offline phrasebook and optional Gemini translation, recommendations, saved places, reviews and marketing/coupons.
- Private workspaces include traveler, reception/finance and hostel management, rental ownership, recruitment and job seeking, tour providers, service providers, and central admin. Session, ownership, account controls, moderation and private-media boundaries are shared with the API.
- Operations include notification outbox, worker, migration/rollback, persistent uploads, verified backups and separate-target restore, systemd and Nginx. The full-sized disposable ecosystem tests cover cross-module flows and data recovery. See the [regression results](REGRESSION_TEST_RESULTS.md) for specific coverage and gaps.
- `delete /api/admin/service-categories/:id`
- `delete /api/admin/services/:id`
- `get /api`
- `get /api/admin/account-access`
- `get /api/admin/central/cases`
- `get /api/admin/central/health`
- `get /api/admin/central/records`
- `get /api/admin/central/summary`
- `get /api/admin/marketing`
- `get /api/admin/moderation`
- `get /api/admin/moderation/history`
- `get /api/admin/rental-owners`
- `get /api/admin/service-categories`
- `get /api/admin/service-providers`
- `get /api/admin/service-requests`
- `get /api/admin/services`
- `get /api/app`
- `get /api/environment`
- `get /api/health`
- `get /api/job-applications/:id/resume`
- `get /api/job-seeker`
- `get /api/job-seeker/documents/:id`
- `get /api/marketing`
- `get /api/recruitment`
- `get /api/rental-owner`
- `get /api/service-categories`
- `get /api/service-provider`
- `get /api/service-requests/:reference`
- `get /api/services`
- `get /api/services/:slug`
- `patch /api/admin/service-requests/:id`
- `post /api`
- `post /api/admin/service-categories`
- `post /api/admin/services`
- `post /api/app`
- `post /api/job-seeker/documents`
- `post /api/rental-owner/media`
- `post /api/service-provider/media`
- `post /api/services/:id/request`
- `put /api/admin/service-categories/:id`
- `put /api/admin/services/:id`

## Functional surfaces

- Public marketplace and content include home and hero, hostels and rooms, availability and booking, rentals and inquiries, jobs and applications, tours and reservations, services and requests, articles and guides, offline phrasebook and optional Gemini translation, recommendations, saved places, reviews and marketing/coupons.
- Private workspaces include traveler, reception/finance and hostel management, rental ownership, recruitment and job seeking, tour providers, service providers, and central admin. Session, ownership, account controls, moderation and private-media boundaries are shared with the API.
- Operations include notification outbox, worker, migration/rollback, persistent uploads, verified backups and separate-target restore, systemd and Nginx. The full-sized disposable ecosystem tests cover cross-module flows and data recovery. See the [regression results](REGRESSION_TEST_RESULTS.md) for specific coverage and gaps.
