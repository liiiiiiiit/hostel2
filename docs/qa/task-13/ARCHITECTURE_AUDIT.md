# TASK 13 — Architecture audit

Date: 2026-11-29, Asia/Yerevan. Scope: source inventory, traceability, disposable local baseline. **PARTIAL acceptance: native checks PASS; browser and real-VPS acceptance BLOCKED/NOT RUN.**

## Provenance and controls

GitHub repository metadata and `git ls-remote --symref origin HEAD` agreed that the actual default is `codex/12-production-readiness` at `a205c455a7df2f2fa33b211716698629ce63f689`. The clean prior QA branch ended at `f26fe521366d5db63de3ee51a9dfec8972ec6a7d`; this audit continues from that exact accepted local commit in child branch `codex/qa-task-13-architecture-audit-20261129`. The preceding QA delta is one hosted-preview guard/regression and one report; all original platform behavior remains the default-source implementation. Task 13 adds investigation documents, not new product features or changes to tests. See [baseline](BASELINE_RESULTS.md) and [defects](DEFECT_REGISTER.md).

Only local temporary SQLite databases/assets and loopback services were used. No production or real staging calls, credentials, mutations, VPS actions, deployment, merge, or production data copies. Historical reports from prior branches are evidence for their specific commits, not the current deployment. Native and schema checks were independently rerun. The previous local Git push lacked authentication; this audit does not assume the QA branch is published or attempt to bypass that boundary.

## Architecture and dependencies

| Layer | Current authoritative source | Responsibility |
| --- | --- | --- |
| UI | React 19, TypeScript 5.9, Vite 8; `src/main.tsx`, `src/App.tsx`, `src/views`, `src/components` | Client-rendered SPA, lazy views, browser History/hash routing, responsive layout, CSS/Tailwind, motion, icons |
| Presentation state | `src/services/store.ts`, `src/context/LanguageContext.tsx`, `SavedPlacesContext.tsx`, module service clients | Server-owned state cache, ordered mutation queue, revision handling, locale persistence, guest local favorites and account sync |
| Web/API | Node.js, Express 4, Zod 4; `server/dev.ts`, `server/api.ts` | Production static HTML/assets, localized metadata/SEO, central action envelope, dedicated module REST endpoints |
| Domain | `server/domain.ts`, `operations.ts`, `accounts.ts`, service/provider/recruitment/moderation/admin modules | Business rules, validation, resource ownership, pricing, transitions, transactional records |
| Data access | `server/database.ts`, `repository.ts`, `relational-store.ts`, `relational-schema.ts`, `@libsql/client` | Scoped loading and flushing, native SQL modules, SQLite local/remote compatibility, transaction/write serialization, migrations |
| Auth | `server/passwords.ts`, `session-config.ts`, `authorization.ts`, `action-authorization.ts`, `src/utils/authorization.ts` | Scrypt verifiers, hashed opaque sessions, role/capability hydration, scoped decisions, revocation and audit |
| Runtime | `ops/staging`, `ops/persistence`, `scripts/worker.ts`, `scripts/backup.ts`, `scripts/database.ts`, release docs | Nginx, systemd web/worker/backup services and timers, persistence checks, staged environment boundaries, verified recovery |
| Alternative hosting | `api/app.ts`, `vercel.json`, `server/preview.ts` | Vercel adapter, read-only sample preview without DB, prior QA branch runtime hosting guard; not assumed deployed |
| Verification | `server/*.test.ts`, `src/**/*.test.ts`, `scripts/*smoke.mjs`, `.github/workflows` | Native tests, actual local HTTP/DB integration, built-client checks, browser/device and disposable CI tests |

```mermaid
flowchart TD
    Browser["Browser: React / Vite"] --> Router["App routes and contexts"]
    Router --> State["ApiStore and module clients"]
    State --> API["Express APIs"]
    API --> Auth["Session and authorization"]
    Auth --> Domain["Domain services"]
    Domain --> DB["SQLite / libSQL transactions"]
    Domain --> Media["Media storage"]
    Worker["Scheduled worker"] --> DB
    Worker --> Notify["Optional notification delivery"]
    Backup["Verified backup / recovery CLI"] --> DB
    Backup --> Media
```

## Frontend and navigation

`main.tsx` mounts LanguageProvider, SavedPlacesProvider and Bootstrap. Bootstrap queries `/api/app` once; `App.tsx` subscribes to ApiStore and refreshes every 15 seconds when ready. The client uses a serialized action queue and revisions to avoid stale responses overwriting newer login/tracking state. API errors maintain a retry state; the offline phrasebook is intentionally available without API. Public paths are localized (`/fa/`, `/en/`, `/ru/`, `/hy/`), Persian default. Private views and tracking use hash paths. `public-routes.ts` and `navigation.ts` define the exact route inventory in [FEATURE_INVENTORY.md](FEATURE_INVENTORY.md). `Header`, `Footer`, `DashboardLayout` and per-module panels are reused; modern central admin uses a scoped shell and lazily enters legacy editors.

Frontend permission checks are presentation hints; actual privilege decisions are server-owned. Layout and language dictionaries are not proof of complete translation/accessibility; physical browser checks remain blocked locally. Guest comparison is intentionally browser-local; account saved places have DB persistence. Public SEO HTML is generated separately from the client's state for crawlers; it deliberately omits full availability aggregation. Public SSR, hydration, browser navigation, and backend visibility must agree.

## Backend request and persistence flow

`createApi()` mounts environment/health, base state and action endpoints, media, recruitment/seeker, service, rental owner, central admin and demo routes. The central action envelope is constrained by Zod and a complete action-to-permission mapping (112 entries independently enumerated). Domain-specific handlers implement ownership/consent, publication and transitions; older operations use `Store` via the `Database.transaction()` compatibility adapter, which loads scoped data and flushes changes. Newer modules use native SQL and optimistic revisions. A write queue plus local SQLite transaction/WAL and busy timeout handle process-local/database coordination. Read projections in `repository.ts` and public-state/media helpers shape the output. `API_INVENTORY.md` catalogs all dispatch actions and HTTP route families.

Schema versions 1–3 execute before additive module migrations; fresh audit SQLite reports all readiness flags true. Physical metadata includes 81 tables and 90 explicit indexes, plus 95 constraint/automatic indexes. The source preserves migration backups/legacy tables intentionally. `DATABASE_ERD.md` records all columns, primary keys, declared foreign keys, indexes, and conditional demo tables. Not all logical ownership/reference fields have declared FKs; do not confuse a declared schema with universal history or policy enforcement. Migration, versioning and user-facing record consistency require targeted follow-up, including old-data fixtures.

## Authentication and authorization

The common login modal sends `login`/`registerTraveler` via the API. Registration is traveler-oriented; administrators provision/approve provider access. Scrypt password material is stored separately from user identity. A server-created opaque session is stored as a hash and checked for expiry and active identity; session cookie name/security varies by verified environment. Password recovery and email verification use persisted one-use token records. `authorization.ts` reloads permissions for live sensitive operations, supports historical provider capabilities, and records access changes. Admin is an all-permission role; owner/provider capabilities augment existing roles instead of duplicating identities. Domain services still enforce assignment, ownership, consent and receipt scope. The [permission matrix](PERMISSION_MATRIX.md) distinguishes those resource rules from top-level action policies. This is a defensive architecture review, not a security certification or live probe.

## External integrations and intentional fallback behavior

| Integration | Source and boundary | Status in Task 13 |
| --- | --- | --- |
| Resend email | `notifications.ts`, outbox delivery with retries; configured sender required | Native mock/unconfigured checks; no live sending |
| Telegram | `notifications.ts`, optional shared alerts | Mock/unconfigured; real delivery NOT RUN |
| Gemini | `translator.ts` server-only; offline phrasebook in `src/content/phrasebook.ts` | Mock provider and unconfigured errors; staged/testing restrictions; real language quality NOT RUN |
| Local filesystem / optional Vercel Blob | `media.ts`, Sharp optimizes/strips metadata, durable deletion queue | Local temporary native tests; Blob simulated in backup fixture; live external storage NOT RUN |
| Maps and imagery | map components and linked third-party basemaps/Google/Yandex, externally hosted images | URL/coordinate/helper tests; map availability/imagery rights/locations NOT RUN |
| Payments | On-property financial entries and agreed values; no online card/payment gateway | Intentional; finance is internal receipt/settlement tracking, not payment processing |

## Deployment and background processing

The existing VPS model is Node/Express behind a loopback Nginx reverse proxy with TLS and systemd. `ops/staging` specifies a separate service identity, HTTPS origin, port, local storage, host-specific cookie identity, basic authentication, noindex and required egress service. Production persistence guidance uses distinct data/backup location, worker and recovery guard. Separate Nginx/systemd configs and environment examples are source-inspected; their installed VPS versions, permissions, firewall, service state, TLS, timers, outbound rules, and disk capacity are **NOT RUN**. No localhost or real certificate claim based on a hostname alone.

`scripts/worker.ts` invokes `scheduledWork` once or every 60 seconds. `server/jobs.ts` handles pending expiry, reminders, escalation, small media cleanup batches, expired token/session/rate-limit cleanup; `notifications.ts` processes a durable leased outbox. `ops/cron.example` documents an alternative scheduler. `scripts/backup.ts`, `backups.ts`, `backup-files.ts`, `persistence.ts` and recovery ops implement encrypted full backup, verification and separate-empty-target restoration; UI health summarizes observations, restoration remains operator workflow. No production recovery drill was performed.

## Prior-task evidence reconciliation

| Prior task | Historical report independently cross-referenced | Current source / audit evidence | Current remaining acceptance |
| --- | --- | --- | --- |
| 01 | STAGING_VERIFICATION.md | environment/session guards, ops/staging, isolation tests PASS | Actual VPS identity/egress and browser |
| 02 | PERSISTENCE_VERIFICATION.md | migration/persistence/backup modules; native restore fixtures PASS | Operator full recovery, live data compatibility |
| 03 | DEMO_DATA_VERIFICATION.md | guarded demo manager, native synthetic generation and rollback fixtures PASS | Real staging approval and demo UI |
| 04 | QA04_TEST_RESULTS.md | QA04 regressions, reservation/API/domain tests PASS | Module-specific browser acceptance |
| 05 | RBAC_TEST_RESULTS.md | closed action policies, five roles + capabilities, native tests PASS | Detailed role journeys, operational controls |
| 06 | JOB_SEEKER_TEST_RESULTS.md | private seeker pages and normalized profile/docs, native tests PASS | Browser flow, consent/deletion UX |
| 07 | EMPLOYER_RECRUITMENT_TEST_RESULTS.md | employer organization/lifecycle, interview pipeline, native tests PASS | Provider browser, schedule presentation |
| 08 | CONTENT_MODERATION_TEST_RESULTS.md | moderation state/history and visibility enforcement, native tests PASS | Four-language queue and publication browser |
| 09 | RENTAL_OWNER_ARCHITECTURE.md | shared property editor, owner scope and consent rows, native tests PASS | Rental owner dashboard browser |
| 10 | SERVICE_PROVIDER_TEST_RESULTS.md | shared taxonomy/listings, provider scope/verification, native tests PASS | Service-provider browser |
| 11 | CENTRAL_ADMIN_TEST_RESULTS.md | 25 registry modules, shell/legacy projections, native tests PASS | UI completeness, data volume acceptance |
| 12 | RELEASE_NOTES.md, RELEASE_PERFORMANCE.md, RELEASE_READINESS_REPORT_FA.md | release headers/SEO, local load and schema tests PASS | Release controls, actual VPS and physical device gates |

Past reports record prior default branches, older counts and historical CI; for example IMPLEMENTATION_PROGRESS is dated October and describes the earlier two-version schema/76 tests, while observed current fresh DB is v3 and the native suite has 283 tests (including prior QA guard). This is dated documentation, not a reason to replace the current source or report counts. See [defect register](DEFECT_REGISTER.md) for documentation normalization proposal.

## Tests and CI

Four workflow files: `browser-audit.yml` (standard native/build/built/real browser tests plus four languages and WebKit); `persistence-recovery.yml` (disposable managed storage and recovery); `staging-isolation.yml` (disposable staging/HTTPS and synthetic flows); `release-readiness.yml` (isolated workload, assets, production-mode browser). These trigger PR/dispatch, not normal branch push. Historical CI is not a current rerun. Native `npm test` independently returned 283/283, no skips; first-party browser gates could not launch. See [test coverage](TEST_COVERAGE_MATRIX.md) and [baseline](BASELINE_RESULTS.md).

## Architectural findings

- Hybrid state/SQL model is a conscious compatibility layer, not two databases. Whole-array public/legacy projections and duplicated dispatch branches need performance/contract review, not a blanket rewrite. Modern paginated service and central admin APIs coexist with older scoped state.
- 107 action names have frontend feature-code references; five appear as legacy/compatibility candidates, not conclusively unused. Moderation and recruitment have superseding primary workflows. Preserve API compatibility until usage and business requirements are reviewed.
- Direct source review and separate React static-markup execution reproduce one homepage fallback inconsistency (guest account falls back with empty job/tour catalog despite populated state) and a missing Russian/Armenian skip-link translation. The storage fallback text is a static source observation only. Browser confirmation remains pending; no product fix was made in this inventory task.
- Unconfigured preview/translation, offline phrases, conditional demo controls and on-arrival payments are intentional behaviors, not fake production functionality. External-provider success requires authorized integration checks.

The architecture is sufficiently mapped to proceed with module-specific QA, but a complete browser/VPS acceptance and defect resolution program remains open. No production readiness claim.
