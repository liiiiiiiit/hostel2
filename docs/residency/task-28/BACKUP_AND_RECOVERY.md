# Backup and recovery

Logical backups pin private encrypted files under the database write lock and include their digests in the authenticated encrypted snapshot. Known residency audit triggers are deliberately restored without executing arbitrary backup triggers. The manifest must account for every undeleted private document. Missing or inconsistent files fail the backup.

Keep the document key separate from the backup key. Restore into an absent SQLite target, an empty separate media directory and an empty 0700 directory from `RESTORE_RESIDENCY_PRIVATE_DIR`. Recovery must preserve the source document key until controlled re-encryption or closure. Existing backup tools verify a disposable restore before publishing. For a VPS drill, verify one encrypted file end to end and prove no public URL can reach the restore directory.
