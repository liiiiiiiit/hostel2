# Tour provider and moderation results

Synthetic accounts and isolated local SQLite only. Tests use the existing admin-created provider API and normal provider sessions, not database-created fake accounts. See `server/task19-tour.test.ts`, existing `server/api.test.ts`, `server/authorization.test.ts`, `server/moderation.test.ts`.

| Step | Expected and actual |
|---|---|
| Administrator creates provider A and B; each logs in | PASS — independent identities and ownership; normal dashboard `owned` filters return respective listing only |
| A creates draft, edits to submit | PASS — draft → pending_review; neither state public; actual title and data retained |
| Admin rejects, A corrects and resubmits | PASS — rejected label then pending, correction persists |
| Approval only then separate publish | PASS — approved/unpublished never appears in guest catalog; published card has corrected itinerary and 12000 AMD price |
| Provider edits published tour | PASS — edited tour returns to pending_review, then admin republishes; old version edit rejected without overwriting |
| Admin suspends and archives | PASS — card uses actual Suspended then Archived; archived record retained; only provider B's tour public |
| Role edit via `saveProvider` | PASS — role immutable in this specific editor; existing authorized role-change regression passed in full suite |
| Disable B | PASS — B's session revoked, public tour disappears; admin retains management record with `publiclyVisible=false` |
| Reactivate B and log in again | PASS — existing listing visible again; admin projection true; record IDs unchanged |
| Admin oversight | PASS — two tours retained; existing moderation suite confirms hidden/unhidden and legacy flags |

The central moderation workflow distinguishes eight states; the raw publication checkbox indicates a publication request, not a confirmed moderation decision. Task19 corrects labels in both management modes and public catalog eligibility. `Tour` receives an optional additive read-only projection; it is not persisted as a new field or used to authorize writes. No new provider capabilities or role assignment routes.

Browser login, real provider card, mobile booking, and admin oversight steps are present in `scripts/provider-browser-smoke.mjs`, with additional pending/published badge and homepage navigation assertions. Browser execution BLOCKED before rendering; no screenshot or visual claim.
