# TASK 14 — Verified encrypted backup and separate recovery

Tested commit `e07a360dadd2bfd41989fe64727f6417ce1f4c9d`. Actual fresh isolated ecosystem, including accounts, room inventory, reservations, ownership, applications/private resumes, tour/service/rental requests, review/coupon/article data, moderation/operational histories and uploaded media. The fixture is fake, generated privately and removed at the end; no archive/key is published or copied into production. Final smoke command exited 0.

## Source behavior inspected

- `scripts/backup.ts` commands create, verify, restore. Backup target source must already exist; restore requires a separate new DB and media destination. `storage-paths.ts` canonical path guards reject source/target aliases and existing destination. Managed storage requires the current recovery guard when appropriate.
- `backups.ts` captures full SQLite table/index/schema state, all values including binary/large integers, sequence metadata, registered local media and unregistered extra media. It checks SQLite integrity and FKs; unsupported view/trigger schema is refused rather than silently omitted. Media pinning preserves snapshot bytes if a separate writer deletes a file after capture. Configured remote Blob is an optional separate backend.
- `encryptSnapshot` uses AES-256-GCM, a fresh random IV, authentication tag and 32-byte key. `backup-files.ts` writes a private exclusive partial, fsyncs, decrypts and restores to a separate verification target before publishing an archive and receipt, rather than claiming success based on archive creation alone. Verification compares recovered table values and media/extra files. Retention keeps minimum verified copies and does not treat corrupt/unverified partials as valid recovery points.

## Actual executed end-to-end scenario

Preconditions: full temporary demo batch and actual API-created user/booking/inquiry/application/tour/service records; web/worker stopped after persistence check, media registered with valid optimized WebP plus one synthetic unregistered historic file. Local-only environment and fresh random backup key, no external credentials.

| Case | Step / expected | Actual | Status |
| --- | --- | --- | --- |
| D14-B01 | Snapshot source and run actual backup CLI | Verified encrypted archive, complete rows/media metadata published | 83 tables, 8789 rows, 1 registered media asset, 1 extra historic file; archive 2,727,583 bytes | PASS |
| D14-B02 | `backup.ts verify` on archive | Independent decrypt/restore verification and correct receipt | Verified archive SHA-256 matched recomputed file checksum; snapshot fingerprint matched source | PASS |
| D14-B03 | Inspect archive mode and encrypted profile text | Private 0600 file, plaintext synthetic Unicode profile absent | Mode 0600; plaintext profile not found; implementation uses authenticated AES-256-GCM | PASS |
| D14-B04 | Corrupt a private copy of archive by changing one byte, verify | Reject tampered backup; no valid receipt/success claimed | Expected verification exit 1; original intact | PASS (expected failure) |
| D14-B05 | Run actual restore CLI into a distinct empty fixture location | Never overwrite source; recovered DB + media | Restore exit 0, original remains separate; source/restored all-table, index, sequence/media fingerprint **equal** | PASS |
| D14-B06 | Check restored database | Versions 1–3, ready, no FK violations | schemaReady=true, 90 explicit indexes, missingTables=[], missingIndexes=[], integrity_check=ok, FK 0; all module flags true | PASS |
| D14-B07 | Compare counts, run recovered app, independent login and actual business reads | Original identity, Unicode profile, five business records and favorite, correct statuses | All equal; actual API login and lookups succeeded | PASS |
| D14-B08 | Serve registered WebP bytes through actual source/recovered HTTP and SHA-256 compare; read extra media | Byte-exact media recovery | Both checksum and extra-file content equal | PASS |

Archive and snapshot hash values are computed and compared inside the harness; the logs deliberately emit equality evidence and aggregates, not private archive contents, credentials, receipts, individual row records or key. The snapshot fingerprint covers *all* recovered rows (not just selected aggregate counts), including original credential/session/token and private PDF BLOB values without disclosure. Counts in [persistence results](PERSISTENCE_TEST_RESULTS.md) were independently compared before recovered-app login creates new sessions/rate-limits.

## Existing fault/recovery regressions executed again

| Reference | What actually ran on disposable files / expected | Result |
| --- | --- | --- |
| `backups.test.ts` | Encrypted round-trip, separate target, corruption rejection and no overwrite; complete provider/credential/session/request SQL value equality | PASS |
| `backups.test.ts` | Cloud restore with simulated Blob storage, rewritten object keys | PASS (mock provider, not live Blob) |
| `backups.test.ts`, `persistence.test.ts` | Failed recovery removes newly written local media, injected interrupted target commit rolls back, same empty target can recover after fault | PASS |
| `persistence.test.ts` | Corrupt/missing media, mismatched sizes, unsupported schema or invalid backup source/size limit cannot publish a verified result | PASS |
| `persistence.test.ts` | Media pinning across independent writer after DB capture keeps snapshot bytes | PASS |
| `persistence.test.ts` | Retention preserves minimum verified recent copies, skips corrupt archive, leaves explicit interrupted `.partial` evidence intact | PASS |
| `persistence.test.ts` | Correct big integers/BLOB and autoincrement sequence, WAL-safe offline relocation, original files preserved | PASS |
| `persistence.test.ts`, migration/regression suites | Verified migration guard refuses stale or missing recovery point, injected migration failure leaves previous recovery usable | PASS |
| `qa04-regressions.test.ts` | Media deletion SQL rollback keeps bytes; interrupted committed cleanup retries safely; reattach cancels deletion; restored queue cannot delete source | PASS; original injection assertions retained on actual transaction seam |

The interrupted backup acceptance covers simulated partial-file artifacts, failed publication/restore and transaction fault injection in the existing suite. Actual abrupt process termination was independently executed for a database write transaction; abrupt termination at every backup publication/fsync phase and actual filesystem power loss were **NOT RUN**. No claim of real remote/cloud failure durability or production filesystem backup throughput.

## Commands and operator acceptance boundaries

Final harness command `env -i PATH="$PATH" LANG=C.UTF-8 node --import tsx scripts/task14-ecosystem-smoke.mjs` exit 0. Within its generated private environment: `node --import tsx scripts/backup.ts` (exit 0); `node --import tsx scripts/backup.ts verify <private archive>` (0); same verify on corrupt private copy (1 expected); `node --import tsx scripts/backup.ts restore <private archive>` with explicit separate empty target (0); `node --import tsx scripts/database.ts check` on both source and recovered fixture (0). The 287 native tests pass, and prior Task13 browser limitation still stands.

Operational backup circumstances NOT RUN: real source DB size and file permissions, disk availability, actual timer/reboot, separate host/offsite archive policy, retention/key management, scheduled restore drill and real provider storage. Keep backup keys separately and accept live storage changes only with owner approval and verified recovery. Do not use this temporary harness on a deployment checkout or route synthetic accounts to production.
