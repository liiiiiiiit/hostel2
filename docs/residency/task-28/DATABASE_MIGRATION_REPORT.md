# Migration report

The additive `residency-v1` migration runs through Database initialization and records its name in `module_migrations`. The base schema version stays at 3. Production configured with `REQUIRE_MIGRATION_BACKUP=true` must complete the existing offline backup guard. The integration test reapplied the migration with existing cases, checked readiness and restored a SQLite snapshot. Base schema rollback rejects a migration with residency records. It can remove an empty residency schema as part of the previous rollback path.
