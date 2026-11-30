# TASK 20 — Services marketplace functional QA

2026-11-30 (Asia/Yerevan). **Native/API and isolated CI browser acceptance PASS.** Base default `codex/qa-task-19-tours-20261130`, `46d2773afa36f85532732a35135b03763e2dd9b5`. QA branch `codex/qa-task-20-services-20261130`. Tested local code `1bd7a802f26e77890324582bc76c8e420aac8fb9`; GitHub code commit `6f97fee582ffcb1e2fa43776d0b2bcf51057c7c8` has identical tree `08049d33f55a99cd8aed54b509c27c1cdc6496bd`. Four CI workflows passed against PR head `6e16624c4f1e08418ef620a26ab504afead74eb4` (same product code plus reports). No standalone MASTER QA file was found in repository; applied explicit Task20 scope and established Task01/19 isolation/evidence conventions.

## Actual architecture

| Area | Existing implementation |
|---|---|
| Business | `service_provider_accounts`, `service_provider_listings`, `service-providers.ts`; additive account capability, not replacement identity |
| Directory and taxonomy | `service_categories`, `service_listings`, `services.ts`, `service-routes.ts`, `service-pages.ts` |
| Requests | `service_requests`, `service_provider_request_access`, guest receipt, consented owner view |
| Verification and moderation | `service_verification_reviews`, `content_moderation`, `service_provider_events`, audit history; independent verification and publication |
| UI | `ServicesAdmin`, `ServiceProviderView`, `HomeView`, `ServicesView`, `ServiceDetailView`, `ServiceTrackingView`, central admin |

## Result matrix

| Case | Evidence | Result |
|---|---|---|
| Account and permissions | Admin-created provider and existing user authorization, independent rental capability, profile revisions, suspension/session revocation, multiple listings | PASS native/HTTP |
| Categories | Four locales, ordering, edit, inactive hide, reactivation, dependent deletion rejection | PASS native/HTTP |
| Listing | Localized content, contact, social, location, photos, featured/verification controls, moderation, concurrent/stale updates | PASS native/HTTP |
| Public catalog | Search/category/city/language/featured/verified filters, pagination, detail, sitemap, server homepage projection | PASS native/HTTP and CI browser |
| Requests | Shared and unshared, retry, terminal closed, exact status tracking, historically stored title | PASS native/HTTP |
| Verification & transfer | Rejection/approval/removal, no publication change, evidence privacy, historic sharing not transferred | PASS native/HTTP |
| Admin, history, durability | Central records, provider history, DB reopen, backup restoration, media detach and cleanup, integrity | PASS native/HTTP |
| Real browser | Existing service/provider E2E and expanded status/category assertions | PASS GitHub Actions; 176 directory/detail, 432 provider/admin layouts, responsive four locales, iPad/WebKit |

## Defect register

| ID | Original observed failure | Corrected behavior |
|---|---|---|
| D20-01 (medium) | Ordinary administrator workflow `new → contacted → closed → new` incorrectly returned HTTP 200 for reopening, unlike provider transition rule. Admin form offered all states. | Shared existing provider transition matrix used by both server mutation paths and both editors. Closed is terminal; admin and provider UI offer only valid next states. Stale revisions still conflict. Red test 200 vs expected 409, same test green. |
| D20-02 (medium) | Category deactivation hid detail from guest, but provider summary counted moderation `published` and could not display the inactive category of its own listing; admin management data had no public eligibility field. Home filtered only listing/category flags (not effective provider/moderation availability). | `publiclyVisible` derived from existing directory eligibility in admin/provider projections; homepage uses it; published count reflects actual visible listings, moderation retained separately. Provider dashboard includes active categories plus inactive categories assigned to its own listings; inactive categories not offered when creating new listings. Red projection `undefined` vs `false`; corrected full regression. |

No new schema, dependency, replacement marketplace, payment, contract or appointment confirmation. Category has active/inactive and reference-checked deletion only; no separate category archive model. Service archive/suspension are moderation decisions. Higher-level evidence in companion reports.
