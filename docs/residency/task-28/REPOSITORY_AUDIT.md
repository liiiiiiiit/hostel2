# Repository audit

Baseline verified independently through GitHub repository metadata and Git remote HEAD on 2026-12-18. Default branch `codex/hero-clean-controls`, commit `42ee0ea71973ccd3728297d2823480f9c33ac8ec`.

- React dispatches views in App, localized public paths through public-routes and public-seo, and private views through hash navigation. Header, footer and Central Admin use separate navigation registries. Existing public server rendering is in server/dev.ts and server/service-pages.ts.
- Express createApi owns the shared cookie session resolver, Zod validation, no-store responses and origin protections. Account recovery and verified email are already available. Provider access is modeled with a linked capability record and session revocation.
- Database.sqlTransaction serializes local writes and checks foreign keys. Existing additive modules register in module_migrations. The base schema version remains 3. Platform state serialization uses an explicit set of tables.
- Central Admin separates generic read projections from task-specific workspaces. Residency case text and documents belong exclusively in authorized endpoints.
- The existing image subsystem may publish assets. Residency evidence needs a separate storage and retrieval lifecycle. Existing backups snapshot the database and track public media. Private file backup handling requires independent verification.
- Existing worker uses an outbox for external delivery. Stage and production use their own systemd configuration and persistence roots. No live host was accessed.
- Before code changes, npm ci and build passed. The baseline lint, suite and environment isolation were started against the unmodified tree. Final outcomes are recorded in REGRESSION_TEST_RESULTS.md.
