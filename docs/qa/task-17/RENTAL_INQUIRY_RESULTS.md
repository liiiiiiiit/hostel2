# Rental inquiry lifecycle

All operations use actual local application actions and relational transactions. Base and tested commit: `RENTAL_FUNCTIONAL_QA.md`.

| ID | Preconditions / execution | Expected | Actual / regression | Status |
|---|---|---|---|---|
| I17-01 | Rent requests with valid email and valid phone; one ordinary invalid text | Valid two persisted; invalid no row | New `task17-rental.test.ts` first test: original false expectation failed, now two rows exactly | PASS after fix |
| I17-02 | Rent/visit dates, duration, visit civil time in Yerevan, impossible calendar dates, occupancy | Required fields valid; request rejected otherwise | `src/utils/rental-inquiries.test.ts` and `server/api.test.ts` schedule regression actually run; new request fixture uses future Yerevan calendar | PASS |
| I17-03 | Submit same request concurrently using one request identity, then distinct identity | Same receipt/one row; distinct request separate | New second test: original different IDs, after fix one row for repeated request; distinct request adds second row. Same key with changed duration refuses. | PASS after fix |
| I17-04 | Restart web API instance and DB connection, repeat identical valid receipt | Same persisted inquiry after restart | Actual old server closed, new loopback Express instance and DB opened; same ID; exactly two metadata rows for two distinct requests | PASS |
| I17-05 | One consenting and one private customer request; assigned owner dashboard and admin | Only consented appears to owner; admin retains both | New fourth and existing owner tests; ordinary public state excludes private request records | PASS |
| I17-06 | Existing consented inquiry, transfer property; retry original receipt | Existing receipt only, no new consent or access grant to new owner | New fourth test: new owner still zero historical inquiries after retry; inquiry retained in admin state | PASS |
| I17-07 | Pending → attempt direct completed; valid coordinating → proposed terms → agreed → completed; terminal reverse | Invalid jump/reverse refused; actual valid steps persisted | Original direct complete successful, corrected; final SQL status completed, bookings=0, finance_entries=0 | PASS after fix |
| I17-08 | Owner coordination and stale version; rejection/cancellation | Existing graph and stale version enforced | Prior owner API case verifies coordinating & stale status; synthetic ecosystem generates rejected/cancelled/completed via valid real domain path | PASS for executed steps; exhaustive owner-request transition pairs NOT RUN |
| I17-09 | Private guest receipt tracking, no admin internal notes | Correct guest's receipt persisted; no admin note in guest response | Existing `api.test.ts` property publication/receipt privacy test now follows legitimate transition sequence before asserting agreed and redaction; new repeat case gets own receipt | PASS native |
| I17-10 | Suspended, archived, no-inquiry property, public preview | New requests not accepted; public discovery excludes suspended/unpublished entries | Existing `rental-owners.test.ts`, `domain.test.ts`, `api.test.ts` preview and visibility tests; current new fourth case | PASS |
| I17-11 | Actual phone/email form, rapid submit and tracking notice | UI error for invalid contact and one POST for synchronous double submit; receipt clarifies nonbinding workflow | New Playwright test in `scripts/browser-smoke.mjs`, engine blocked before any UI assertions | BLOCKED |

## Status model (unchanged owner policy; now shared by admin)

| Current | Allowed next |
|---|---|
| pending_review | coordinating, rejected, cancelled |
| coordinating | proposed_terms, rejected, cancelled |
| proposed_terms | coordinating, agreed, rejected, cancelled |
| agreed | completed, cancelled |
| rejected, cancelled, completed | terminal |

Administrator can retain the same state to edit private notes; owner mutations require previous status and optimistic timestamp. A recorded agreement is a coordination state rather than signing a contract, processing money, or booking inventory. The application has no new lease/payments/reservation integration in this task. The tracking UI includes a coordination-only notice in fa/en/ru/hy.

## Retry metadata and safe migration

The optional `requestId` API field is supplied by the new form. A request identity is tied to the same actor and submitted data, with a hashed fingerprint; normal same-form retries reuse the key, distinct changes generate a new key. The durable `rental_owner_inquiry_requests` row stores hashed identity, fingerprint and unique inquiry FK. It is created together with the inquiry/consent transaction, not a second business record or new source of truth. It is not returned by public or owner state. Repeating an accepted request does not repeat moderation/consent side effects; only retrieving the accepted receipt, not opening an inquiry on a now-hidden listing.

Existing no-key API clients continue to operate (legacy requests cannot be durably deduplicated). The new module migration is additive and uses existing schema readiness, migration protection and backup machinery. The new regression reconstructs the prior schema in a synthetic disposable DB without altering the existing legacy inquiry, applies migration by restart, checks existing receipt, writes a new keyed record and restarts again. Every involved database passes integrity and FK checks. Existing general backup and rental-owner restore tests pass; separately backing up nonempty new retry metadata was not executed in this task. Production migration requires verified current backup and explicit operational authorization.
