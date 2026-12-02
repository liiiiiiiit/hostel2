# Query analysis and measured improvement

Actual query plans and 30 timings per query in [before](evidence/load-before.json) and [after](evidence/load-after.json), using the same schema and synthetic counts. Large post-change p95: recent accounts 0.25 ms (`SCAN users USING INDEX users_admin_recent`), contains name 0.94 ms (`SCAN users`), inventory lookup 0.08 ms (`SEARCH bookings USING INDEX bookings_inventory (hostel_id=? AND room_type_id=? AND status=? AND check_out>?)`). Inventory plan measured before booking writes, sparse data; not proof of high occupancy latency. Offset pagination benefits from index order but still walks previous rows; substring scan remains expected. No new index without workload evidence.

## Confirmed bottleneck QA23-01

`visibleState()` ran one `rental_owner_properties` query per **already authorized** rental. Measured via real transaction execute trace, five samples each after warmup. Bounded 200-ID groups preserve the selection, missing association default, disabled inquiries, assigned/unassigned flags, and order. No cross-request cache or relaxation of publication/ownership. No new fields or schema. Test on 205 rentals red (205 instead of 2 lookups) then green (2), with explicit true/false/default flag cases.

| Dataset | Queries before → after | Owner lookup p50 ms | Entire SEO projection p50 ms |
|---|---:|---:|---:|
| 20 rentals | 20 → 1 | 0.65 → 0.15 | 18.12 → 16.89 |
| 250 rentals | 250 → 2 | 8.12 → 0.50 | 143.27 → 103.60 |

99.2% fewer owner statements for large fixture; 93.8% lower median traced lookup time. Whole projection improved in five samples but mixed HTTP p95 not consistently improved; catalogue bytes unchanged. Bulk groups keep parameter counts conservative. Existing admin shell stays bounded; job/tour and full public catalogue still hydrate multiple modules, SQL rows are converted to objects and JSON, 91-day availability generates 18,200 rows for 200 room types. Avoid speculative pagination or caching of live inventory: requires a separate API/UI compatibility review and measured repeat workloads. Existing busy timeout 5 seconds, local serialized writer, WAL, foreign keys, rollback, discard failed writer connection, no automatic replay of mutations.

Independent final-lock CI verified 1/2 rental queries for 20/250 rentals, large median lookup 0.49 ms and median projection 110.50 ms. See [CI raw trace](evidence/ci-qa23-load.json).

Database physical allocation fluctuates with checkpoint and WAL (not net business bytes). Candidate small DB + WAL + SHM before 2,364,672 B and after 2,558,312 B; large before 7,851,968 B and after 6,198,480 B. Different checkpoints, not evidence of a reduction of stored data. Actual result counts: one reservation/application, integrity ok. Synthetic WebP storage measurement see reliability report. Long-lived WAL growth and remote libSQL not measured.
