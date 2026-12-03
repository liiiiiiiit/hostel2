# TASK 26 — Database-driven marketing

## Baseline and scope

Verified current GitHub default on 2026-12-03: `codex/task-25-admin-ui-ux-redesign`, SHA `12df236986e8aa702c8fd21b17a12a5e2a723e62`, tree `d43b68fd1742c14dfd0ea4e1ffbe5ee7573b41a8`. Branch `codex/task-26-marketing-promotions-campaigns`, draft [PR #30](https://github.com/liiiiiiiit/hostel2/pull/30). Reviewed current admin navigation, `Store.createBooking`, shared `calculateBookingPrice`/`validateCoupon`, `operations.ts` repricing, scoped SQL hydration, database migration/backup guards, public routes and hero carousel, media upload, moderation, and CI. No alternate marketplace or second pricing engine.

## Architecture

| Layer | Implementation |
|---|---|
| Administration | `MarketingAdmin.tsx`: seven-section editor with live multilingual and device-width preview, templates, campaigns, filtered banner/popup/bar sections, analytics, archive, edit/duplicate/pause/resume. Existing Coupons editor extended with date and edit controls; existing Media registry reused. |
| Server actions | `saveMarketingCampaign`, `editCoupon` through existing action schema, `platform.admin` policy, origin/CSRF controls, rate limiting, serialized transaction and audit. |
| Read API | `/api/admin/marketing` bounded 20-row pagination, status/placement/category/name/date filter and deterministic sort, real totals, bounded listing/coupon selection and activity. Admin permission required. `/api/marketing?page=…&listing=…&language=…` no-store; published eligible campaigns only, minimal public rendering fields. |
| Persistence | `marketing_campaigns` primary key UUID, version >0, constrained publication, start/end/priority indexed, unique case-insensitive coupon FK with restrict-delete, validated JSON visual/translation/targeting config, timestamps. `marketing-v1` module marker; targeted coupon/customer booking index. Additive, no modifications to original coupon/booking tables or schema version 3. Existing `admin_activity` audit and complete backup snapshot reused. |
| Public rendering | `MarketingDisplays` in App; announcement bar, banner, booking banner and dismissible popup; a single additional eligible slide in existing HeroCarousel. Existing six slides are unchanged if no campaign. Device visibility and page-targeted results; public listings retain underlying publication and moderation checks. |
| Pricing | Existing native hostel percentage coupon engine only. Campaign association adds eligibility checks in the same SQL booking write transaction; no financial discount engine for inquiries, jobs, tours, and services. |

### Lifecycle and priority

Publication is administrator-controlled `draft`, `published`, `paused`, `archived`. Derived UTC eligibility is `scheduled`, `active`, or `expired` for published campaigns; `start <= now < end`. Archived records cannot be republished; duplication creates a separate draft with no associated code or usage. Compare/update version atomically. Save draft with incomplete creative contents, but valid configuration types and name. Publishing requires dates, FA/EN titles, at least one page/placement, device visibility and WCAG-style 4.5:1 color-pair contrast. Persian/English text fallback for untranslated fields; no generated business translations.

Server orders active candidates by priority descending and stable UUID ascending (limit 200 for that page). One candidate per placement/device; one popup. Hostel targeting and room type pairs compare selected IDs; rental/job/tour/service/article targets resolve existing listing IDs and canonical moderation/public/provider eligibility. Jobs/tours target selected ID in their existing discovery URL; untargeted campaigns can appear on directory pages. CTA is an allowlisted localized public page, not arbitrary HTML/URLs. Images must reference authorized existing media uploads; deletion reference check includes both desktop and mobile images. Text renders escaped by React; colors, alignment, radius, image position, opacity and other styles are constrained.

Public pages fetch on route change and every 30 seconds while mounted; no-store and failure-safe empty promotions. Next actual expiration scheduled locally (server remains authoritative). Countdown ticks only in its own component. Popup conservative placement limited to nonsensitive browsing pages; native modal, close/Escape, focus return and storage-based display limits without fingerprinting or personal analytics. No tracking cookies beyond existing app sessions. See [limitations](KNOWN_LIMITATIONS.md) for remaining scope.

### Metrics

Campaign totals and time-based status are SQL-derived (an active-by-time campaign may be financially unavailable because code disabled/exhausted). Held/consumed code-bearing reservations count bookings in `pending`, `confirmed`, `completed`, `no_show`; sum of those booking snapshots' discount AMD, not payment or revenue. Remaining capacity = `maxUses-usedCount` (zero max means unlimited) from actual coupon. Released bookings are excluded from current totals, though historical records remain. No attribution or click/impression estimates. Audits retain mutation kind, actor and timestamp in existing activity table. Browser events not sent to server.
