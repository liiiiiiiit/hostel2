# Task 19 — Tour marketplace functional QA

Date: 2026-11-30 (Asia/Yerevan). **PARTIAL: functional/API gates pass; actual browser acceptance remains blocked.**

Repository `liiiiiiiit/hostel2`. Remote default and base: `codex/qa-task-18-recruitment-20261130`, `fbc5987c6cf9549bb1a98f2d2c0a1f08c33aac23`. QA branch `codex/qa-task-19-tours-20261130`; locally tested code commit `cad1fffae266e7be055cf8715f7b3628cb4a673d`; published code commit `540b3338aee7ba8d8e905f30c8150354d5410e60` has the exact same Git tree `fd064818b506cbc381036e264071a084626e1394`. The subsequent commit adds documentation only. The standalone MASTER QA instructions were not present in the checked-out repository; followed the explicit Task 19 specification and the isolation/evidence conventions of Tasks 01 and 18. No live deployment, data changes, remote probing, or production/staging access.

## Existing architecture

| Layer | Actual implementation |
|---|---|
| Account management | `server/provider-accounts.ts`, authorization roles, existing account editor and unified login |
| Tour CRUD and moderation | `server/tours.ts`, `server/moderation.ts`, `content_moderation`, `moderation_events` |
| Booking and tracking | `server/tour-bookings.ts`, actions `bookTour`, `trackTour`, `changeTourBooking` |
| Public experience | `HomeView`, `ToursView`, `TourBookingForm`, `ReferenceTracker` and existing localized routing |
| Provider and admin | `ToursView` organizer/admin modes, `AdminTourBookings`, central admin records |
| Storage | SQLite `tour_listings`, `tour_bookings`, `provider_accounts`, `users`, `sessions`, existing capacity index |

## Results matrix

| ID | Expected / executed evidence | Result |
|---|---|---|
| T19-01 | Two administrator-created providers: normal login, scoped owned records, activation and revoked session | PASS HTTP |
| T19-02 | Title, organizer, route, departure, schedule, duration, itinerary, contact, AMD price and capacity; versioned edits | PASS HTTP |
| T19-03 | Draft, submission, reject, resubmit, approval-only, publication, editing, suspension, archival; legacy hidden behavior via existing suite | PASS HTTP |
| T19-04 | Real moderation badge agrees with moderation state, including pending, approved-only, rejected, suspended and archived, in fa/en/ru/hy | PASS unit + HTTP; D19-01 corrected |
| T19-05 | Public eligibility separate from management visibility; deactivated provider removed from guest catalog and marked in admin projection | PASS unit + HTTP; D19-02 corrected |
| T19-06 | Pending, confirmed, cancelled, stale status, retry, past/impossible dates, guest count, historical price | PASS HTTP |
| T19-07 | 20-person example; last-place concurrency; independent dates/providers; stale tour version; capacity reduction; cancellation/reopening | PASS HTTP + SQL |
| T19-08 | Guest tracking, normal scoped provider reads, central admin count/status, reopen database and app, integrity | PASS HTTP + SQL |
| T19-09 | Actual homepage, booking detail, form, mobile overflow, administrative UI and browser reload | BLOCKED (engine missing); browser assertions prepared |

## Defects verified and corrected

| ID | Severity / original observation | Fix | Evidence |
|---|---|---|---|
| D19-01 | Medium. Provider submission stored `published=true`, `approved=false`, `pending_review`. The card's old raw flag badge said Published while a separate moderation label said Pending review. Similar misleading Draft labels were possible for approved-only, rejected, suspended and archived content. | `tourStatusLabel` uses canonical moderation first, translated in all four languages, with legacy fallback. One primary status badge; separately display the administrator-hidden indicator if applicable. | Focused unchanged legacy badge mapping assertion failed: actual `منتشرشده`, expected `در انتظار بررسی`; corrected mapping passes all four languages/eight statuses. Real moderation transition HTTP test passes. |
| D19-02 | Medium. Admin management response legitimately includes inactive providers' listings. Homepage and public tours view previously filtered only raw flags, while guest API already excluded inactive-provider tours. The admin public-page projection regression found the missing eligibility field (`undefined` versus `false`). | `readTours` projects `publiclyVisible` using the exact existing eligibility condition; both public UI consumers share `isPublicTour`. Management rows remain intact; server booking eligibility and authorization are unchanged. | Red HTTP projection test then green; active/inactive admin projection, guest list and helper pass. Visual confirmation deferred until a working browser. |

## Boundaries and known product behavior

- `schedule` is free text (dates or recurring days), not a normalized departure calendar. Capacity is per tour and date, not per departure time. Do not infer that every scheduled date is a guaranteed departure.
- Guest count is 1–100 per request; listing capacity is 1–100000. Price may be null (contact organizer). No invented payment, refund, commercial guarantee, departure calendar, or automated customer cancellation workflow.
- Booking status editor currently supports pending/confirmed/cancelled, including capacity-checked reopening; stale expected status and impossible capacity are rejected. A cancelled state is not a newly introduced irreversible terminal state. Pending bookings continue consuming capacity until cancelled under current model.
- The account editor does not silently change provider role; explicit authorized access-management workflow handles supported role changes. No extra role added.
- No schema or dependency change. Existing records and historical booking snapshots remain preserved. No claim of VPS release approval.

Companions: [Provider](TOUR_PROVIDER_TEST_RESULTS.md), [Booking](TOUR_BOOKING_RESULTS.md), [Capacity](TOUR_CAPACITY_CONCURRENCY.md), [Privacy](TOUR_SECURITY_REPORT.md), [Execution](TOUR_E2E_RESULTS.md), [Persian summary](SUMMARY_FA.md).
