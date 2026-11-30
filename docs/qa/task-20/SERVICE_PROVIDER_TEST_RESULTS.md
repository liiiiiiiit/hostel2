# Service provider accounts, listing and verification results

All accounts, images and content in native fixtures are synthetic. No deployed account used.

| Scenario | Result |
|---|---|
| Admin-created business and ordinary login, existing traveler authorized and re-login required | PASS existing native provider tests |
| Existing service provider additionally granted rental-owner capability | PASS QA20 — both flags independently present; identity preserved |
| Business name, city, bio saved using version | PASS actual HTTP, profile history |
| Multiple service drafts, submitted for moderation, material edit hides until review | PASS existing native; existing same listing table |
| Four distinct-language titles, localized other fields, phone/social/website/map/coordinates | PASS actual public detail and SQL, existing validation regression |
| Provider-created synthetic PNG uploaded, linked cover/gallery, detached, then removed | PASS 201 upload, 200 cleanup, media row count zero, image_removed audit event |
| Admin verification reject, approve, revoke | PASS actual public badge false/true/false while still public; evidence required and restricted by existing tests |
| Admin assigning and reassigning a listing | PASS previous provider regressions — existing accounts/sessions invalidated, listing review reset, verification reset, historical customer requests not automatically assigned |
| Provider suspension | PASS public listing unavailable; provider session revoked, admin `publiclyVisible=false` |
| Concurrent same version listing edits | PASS existing regression exactly one successful update, audit failure atomic |

Provider owned inactive categories now appear in the management editor with localized nonpublished indicator, while active-only selection is retained for new listings. Moderation status is independent of actual availability and verification. New API projection is not persisted or trusted as a writable field.

The existing `scripts/service-provider-browser-smoke.mjs` executed successfully in [Staging isolation CI](https://github.com/liiiiiiiit/hostel2/actions/runs/46351313472), job 141625262594. Actual logs confirm account UI, login, four-language shared editor, scoped image upload, moderation, customer consent and private tracking, persisted request status and profile, and **432** locale/theme/viewport layouts. Disposable CI staging only, not the user's VPS.
