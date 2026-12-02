# Final test case matrix

Evidence tags: **L** large real HTTP harness [CI raw](evidence/ci-ecosystem.json); **S** real CI staging proxy/browser on separate default-sized batch ([workflow](https://github.com/liiiiiiiit/hostel2/actions/runs/46920074652), PASS); **N** actual 329 native suite PASS; **B** browser workflow ([run](https://github.com/liiiiiiiit/hostel2/actions/runs/46920074553), 7/7 PASS). Original test cases are indexed in Tasks13–23; matrix scope is recorded explicitly rather than asserting manual coverage of every pixel/state. All listed executed N/S/B workflows passed; unexecuted subvariants are explicitly noted.

| Case | Actual scope / expected outcome | Evidence/status |
|---|---|---|
| SET-01 | Requested generator counts and validation, replay idempotence | L PASS all primary counts, 13,517 owned rows |
| SET-02 | Two admins, 50 owner, 30 service provider, 200 seeker profiles; unrelated roles preserved | L PASS 65 actual grants + supported second admin promotion |
| A01 | Traveler register/login, multilingual profile, favorite, tracking | L PASS; B actual language/theme/compare/saved workflows where supported |
| A02 | Published accommodation, coupon, duplicate same receipt, manager confirmation, capacity decrement | L PASS |
| A03 | Agreed date proposal, traveler acceptance, manager apply, physical unit, check-in/out | L PASS |
| A04 | Finance amount persisted once after retry; no collection implied by reservation price | L PASS; N exact AMD, settlement/refund coverage |
| A05 | Review before agreed checkout refused; approve eligible historical review, publicly visible | L PASS expected refusal and separate historical moderation; same-stay new review deferred, existing N completed stay test |
| B01 | Manager with multiple assigned hostels, correct booking visible | L PASS; N Task16 multiple properties, price/inventory/operations |
| B02 | Routine independent scopes and account session revocation/suspension | N normal access lifecycle; S actual role editor/login workflows |
| C01 | Rental owner authorized, draft/correction/review/publication | N/S rental-specific flows; L existing published owner selected |
| C02 | Consented inquiry visible to owner, update to coordinating and private tracking | L PASS |
| C03 | No consent, reassignment, private address/history and close transitions | N Task17 + S rental and admin workflow; no claim of all variants on same large record |
| D01 | Employer organization/listing, moderated publication, seeker profile, PDF | N/S full UI; L 200 real profile fixtures and 3 resumes seeded |
| D02 | Actual application repeat, employer receives, shortlist/interview proposal/final acceptance, tracking | L PASS; S actual browser proposal and document |
| D03 | Withdrawal/revoked document, expiry, rejection and independent employer data | N Task18, S recruitment workflow; live hiring not claimed |
| E01 | Tour provider publishing, capacity, bookings, confirmation, tracking | L PASS existing generated listing + actual confirm; S provider UI |
| E02 | Competing final places, cancel/releases, dated capacity, provider scope | N Task19 and S platform flow; no unsupported payment |
| F01 | Service business/profile, listing, moderation/directory | N/S workflow, L selects eligible listing |
| F02 | Consented request and provider contacted update, receipt | L PASS |
| F03 | No consent, suspended provider, reassignment and closed transition | N Task20 and S service workflow |
| G01 | Overlapping permitted identities; 65 capability grants; traveler/seeker preserved | L target counts; N independent capability/account suspension; S role/session lifecycle |
| H01 | Registry menus, search/pagination, dashboard, audit, media/health, exports/import | N Task21 and S central UI; L second admin login |
| H02 | Bulk valid/invalid/stale selection atomicity, preserved records | N Task21/S moderation and central flows |
| I01 | Two repeat migrations, unsupported future marker refusal and unchanged snapshot | L PASS (exit 1 expected) |
| I02 | Worker twice, web mutation, rebuild/restart/persistent cookie | L PASS |
| I03 | Complete encrypted backup after journeys, checksum verified, corruption refusal, separate restore | L PASS exact fingerprint, 84 tables/26,489 rows |
| I04 | Restored login/status/favorite/Unicode/media checksum, 5 business records | L PASS |
| I05 | Separate CI browser ecosystem post-journey archive and final matched table/media | S PASS, [raw](evidence/ci-staging-final-recovery.json) |
| J01 | Reservation/tour contention, idempotency, stale edits, state transitions | N and S existing races; L same-key application/tour/service/booking/finance retries |
| J02 | Temporary database unavailable, real interrupted upload, storage path unavailable, independent lock-holder timeout/recovery | N Task14/23 PASS; real disk-full not tested |
| J03 | Simulated notification failure, lease and retry, disabled external delivery, worker restart | N, L, S; no real customer contact |
| J04 | Session expiration, owner isolation, account suspension | Routine defensive N/S controls; no offensive workflow or penetration certification |
| J05 | Network/translator mock, localized storage-unavailable, user language/theme | B focused Chromium/Firefox; native timeout; provider live calls not run |
| R01 | Local lint/test/audit/build/built client | PASS 329 native, 10 isolation, 12 assets, audit 0 |
| R02 | Release preflight against isolated testing identity | PASS expected refusal, exit 2, productionApproved=false |
| R03 | Actual deployed firewall/TLS/MFA/backup/owner approval | BLOCKED owner evidence; no VPS access |
