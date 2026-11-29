# Rental owner account and property consistency

Environment, code SHA and evidence levels: `RENTAL_FUNCTIONAL_QA.md`. All records synthetic local fixtures. Existing native test references were actually run in final full suite.

| ID | Preconditions and action | Expected | Actual / evidence | Result |
|---|---|---|---|---|
| O17-01 | Administrator creates two owner accounts, then each logs in normally | Existing sessions and credential store used; account capability attached to user ID | Task17 fourth test; existing `rental-owners.test.ts` first case | PASS |
| O17-02 | Grant capability to an existing traveler account; reset password | Existing identity and credential preserved at grant; password reset revokes prior session | Existing explicit authorization/reset fixture; normal accepted new login | PASS |
| O17-03 | Grant service-provider permission to owner A and log in | Multiple authorized capabilities coexist, not replacement primary role | New fourth test asserts both rental owner and service-provider capabilities. Existing Task15 ordinary dashboard fixture includes multicapability account | PASS |
| O17-04 | Create A's three and B's two properties | Explicit relationships, independent dashboard counts | Actual owner dashboard returns 3 vs 2; property SQL uses owner relation rather than matching email. Reviewed `rental_owner_properties.owner_id` FK and `assignRentalOwner` | PASS / INSPECTED relation |
| O17-05 | Transfer one published property with existing inquiries using current assignment version | Withdraw for re-review; two accounts reauthenticate; A has 2, B has 3, no historical inquiry granted to B | Task17 fourth test; prior accepted receipt retry after reassignment remains same; old inquiry remains in administrator records | PASS |
| O17-06 | Suspend owner with active inquiries; reactivate / update profile | Public listing hidden while suspended; stale sessions refused; profile changes versioned | Existing `rental-owners.test.ts` suspension and profile cases; active account creation and reassignment verified. Full suspend→reactivate with all five property types NOT RUN | PASS for tested suspension/profile |
| O17-07 | Concurrent edits and stale assignment version | Only one committed change; aborted audit rolls back data | Existing scoped `rental-owners.test.ts` concurrent transaction, stale assignments and audit rollback | PASS |
| O17-08 | Edit after publication, change price and detach image, request changes/reject/approve/publish | Owner edit requires review; approved content not public until publication | New actual moderation workflow, correct final monthly price and removed asset; suspension/archive then hidden | PASS |
| O17-09 | Check owner dashboard rendering by locale, navigation, profile and mobile | Correct layout, responsive accessible forms | Locale string keys verified by native tests; staging fixture exists but not invoked outside its strict disposable CI guard; local Chromium unavailable | BLOCKED visual / PASS locale key checks |

## Ownership model

`users.id` is the primary account identity. `rental_owner_accounts.user_id` attaches authorization; `rental_owner_properties.property_id` explicitly links a property and `owner_id`, with assignment version and availability flag. `rental_owner_inquiry_access` records the owner at the time of shared inquiry. Account email remains a login identifier; neither assigning a property nor granting inquiry access is inferred from matching email. `grantRentalOwner` requires explicit user ID and an admin action; `assignRentalOwner` uses a versioned property relation. The existing session revocation and authorization model has not been bypassed or replaced.
