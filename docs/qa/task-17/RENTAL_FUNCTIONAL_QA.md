# Task 17 — Rental marketplace functional QA

## Evidence identity and environment

- Verified remote default branch at task start: `codex/qa-task-16-hostel-booking-20261129`, commit `e5de981f9054ce59801ad5a82093984cf92c85df`. Local Task16 file tree was identical. Dedicated QA child: `codex/qa-task-17-rental-marketplace-20261129`.
- Tested product and regression commit: `5619362923b949b9b13328eae32c9e6036c7b873`. The documentation commit follows this code commit.
- Node 24.22.3, npm 11.19.1, existing installed dependencies. All active operations used loopback Express APIs, fresh private temporary SQLite/libSQL DB and local media, with synthetic `.example.test` contacts, generated passwords and no delivery credentials. The new fixtures explicitly disable notifications. Other existing provider tests use mocks. No production/staging site, data, deployed service or notification provider contacted; no deployment or merge.
- PASS means an executed assertion satisfied its expectation. INSPECTED means source only. BLOCKED means the required browser runtime did not launch. NOT RUN means not attempted. No UI visibility claim based solely on an API response.

## Existing architecture reused

| Layer | Files / persistence |
|---|---|
| Public homepage, rental discovery, details, tracking and saved comparison | `src/views/HomeView.tsx`, `RentalsView.tsx`, `RentalDetailView.tsx`, `RentalTrackingView.tsx`, `SavedPlacesView.tsx`, `src/components/HostelLocationMap.tsx`, `PlaceActions.tsx` |
| Owner dashboard and property editor | `src/views/RentalOwnerView.tsx`, `src/components/PropertyManagementPanel.tsx`, `RentalOwnersAdmin.tsx`, `src/services/rentalOwner.ts`, `src/i18n/rentalOwner.ts` |
| Admin workflows | `src/views/AdminPanelView.tsx`, `src/components/ModerationCenter.tsx`, `server/central-admin-registry.ts`, `server/moderation.ts` |
| Auth and requests | `server/api.ts`, `domain.ts`, `rental-owners.ts`, `rental-owner-routes.ts`, `authorization.ts`, `action-authorization.ts`, `public-state.ts`, `repository.ts` |
| Relational store | `properties` (kind rental), `property_translations`, `property_media`, `media_assets`, `rental_inquiries`, `rental_owner_accounts`, `rental_owner_properties`, `rental_owner_inquiry_access`, `rental_owner_media`, `rental_owner_events`, `content_moderation`, `moderation_events`. Added server-private retry metadata table only (`rental_owner_inquiry_requests`). |

## Functional traceability

| ID | Preconditions and execution | Expected | Actual / regression evidence | Status |
|---|---|---|---|---|
| P17-01 | Two administrator-created owners; grant first an independent service-provider capability, then authenticate; create owner drafts | Actual role/capabilities retained; explicit owner ID; multiple properties | New `task17-rental.test.ts` fourth test: first owns 3, second 2, both assigned separately; independent capability present | PASS |
| P17-02 | Make apartments, studios, houses, villas, rooms via owner API; supply multilingual title/description, size, occupancy, nightly/monthly prices, deposit, costs, map point, images | Each type persisted; five draft/submitted properties absent from public state until publication | Five property types all stored and published via actual moderation action; exact price/deposit, synthetic map point and language fields asserted | PASS (API/DB) |
| P17-03 | Edit published studio price and remove second gallery image; save and re-submit | Withdraw until re-review; detach then delete unreferenced media | API accepts update, public listing withdrawn; media asset removed and main photo retained | PASS |
| P17-04 | Studio review requests changes, reject after resubmission, approve, publish, suspend, archive | Approval separate from publication; unpublished/archived content absent | New fourth test exercises actual transitions, republished price 230,000 AMD; hidden at approval and after archive | PASS |
| P17-05 | Active inquiry and owner account suspension; assign property to new owner | Scoped property/inquiry state; historical contact not automatically shared; public withdrawn for review | Existing `rental-owners.test.ts` suspension/reassignment test and new fourth test, including original receipt retry after reassignment | PASS |
| P17-06 | Concurrent editing through independent DB instances, stale version and transaction rollback | Single winner; stale updates and audit failure preserve prior data | Existing `rental-owners.test.ts` concurrent edits and stale assignment; `api.test.ts` versioned property edit | PASS |
| P17-07 | Browse public listings, maps and filters; saved place comparison | Correct public listing metadata only; search, navigation, form and responsive layout function | Native public listing assertions and existing rental map and comparison tests pass. Actual browser gates blocked | PASS (native), BLOCKED (visual) |
| P17-08 | Send rent/visit inquiry, consent on/off, private tracking, edit status | Valid contact/date; one receipt per keyed retry; only permitted transitions; no financial/booking side effects | Three reproducible defects fixed; new integrated tests plus prior tests | PASS |
| P17-09 | Restart local API and DB, reconstruct synthetic old schema and migrate | Preserve old inquiry; retry metadata added/committed; second restart returns same receipt | New migration/restart test + integrity and FK checks | PASS |
| P17-10 | All languages/device dimensions, live map provider, deployed storage and application behavior | Responsive and correct actual rendering | Browser engine missing; actual provider map requests not performed; deployed environments forbidden without authorization | BLOCKED / NOT RUN |

## Defect register

| ID / severity | Reproduction and expected vs actual (original code) | Root cause | Correction / verification |
|---|---|---|---|
| D17-01 **Medium** | Customer enters ordinary non-contact text in phone/email field. Expected reject/no row. Original HTTP response success=true. | Nonempty string accepted; no contact format validation. | Shared email/phone validator used in frontend, API and domain; invalid refused and valid synthetic phone/email each persist. Red → green in first native test. |
| D17-02 **High** | Same client submits identical request twice concurrently, using same generated request identity. Expected one persisted receipt. Original code returns two distinct IDs. Causes duplicate owner workload and conflicting coordination. | No durable idempotency field/lookup; frontend state-only submit protection. | Browser stable per-payload request identity and synchronous busy guard; transactionally persist server-private hashed retry metadata alongside inquiry/consent; return existing receipt for same request; changed payload rejected. Repeat after web/DB restart and transfer checks PASS. New registry does not contain a second inquiry subsystem. |
| D17-03 **Medium** | Administrator marks ordinary pending inquiry completed without coordination or agreement. Expected reject; actual success. | Admin update method had no transition policy, while owner uses shared `rentalInquiryTransitions`. | Admin domain uses same transition graph, missing inquiries no longer silently succeed, version timestamp monotonic; UI select exposes only valid next states. Actual legal path and invalid reversal verified; no finance/booking records. Demo generation now uses normal transitions to preserve same synthetic final statuses. |
| R17-01 **Medium limitation** | Some older integrations omit optional request identity. | Backwards compatibility. | New UI always supplies key, but no-key legacy requests are not deduplicated across separate submissions. Do not merge genuinely independent applicants. Owner should require updated client before relying on idempotency. |
| R17-02 **High release-validation blocker** | Browser runtime unavailable (Chromium/WebKit). | Environment limitation, not demonstrated product defect. | Actual UI/device verification remains BLOCKED. Browser regression implemented, not executed. |
| R17-03 **Migration gate** | Deployment has existing data. | Additive `rental-owner-inquiry-retry-v2` module migration. | Existing protected migration/backup guard used; synthetic migration passed. Deployment requires owner's approved offline migration with verified current database/media backup where configured. Never migrate production here. |

### Red / green failure evidence (sanitized)

Pre-fix native focused run: 4 tests, 1 pass, **3 fail**, exit 1:

```text
invalid contact must not be stored — expected false, actual true
retry should return the existing receipt — expected true, actual false
pending cannot jump to completed — expected false, actual true
```

The fourth property/ownership case already passed. The expanded final regression file contains five cases (includes restart/migration). All five pass, full suite 298/298 pass. First cross-module run after strict transitions had five failures (fixture ecosystem formerly directly set terminal statuses); fixed synthetic materialization to use the actual transitions without changing final-state expectations. Full final run passes every prior test, including Task16.

The UI tracking status now explicitly describes coordination only, not creation of a signed contract, payment confirmation or automatic property reservation. Native DB assertions prove no bookings/finance entries are created by the tested lifecycle. Visual rendering is not certified yet.

See [owner](OWNER_ACCOUNT_TEST_RESULTS.md), [inquiry](RENTAL_INQUIRY_RESULTS.md), [privacy](RENTAL_PRIVACY_REPORT.md), and [E2E gate ledger](RENTAL_E2E_RESULTS.md).
