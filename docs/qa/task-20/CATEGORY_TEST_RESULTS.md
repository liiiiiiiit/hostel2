# Category lifecycle QA

Native regressions (`server/services.test.ts`, `server/service-providers.test.ts`):

| Case | Observed |
|---|---|
| Create two synthetic categories with all four names | PASS |
| Rename in all four locales and reorder category B from 101 to 99, A remains 100 | PASS public order B then A, exact localized values |
| Save listing assigned to A | PASS |
| Deactivate category with existing listing | PASS public category/directory/detail unavailable; listing row retained |
| Delete category referenced by a listing | Rejected 409; no lost listing |
| Reactivate category | PASS listing visible again where other publication rules met |
| Provider summary during deactivation and reactivation | PASS 1 → 0 → 1 actually available; moderation stays published |
| Admin projection | PASS false/true for inactive/active category, false for suspended owner |
| Delete unreferenced category; concurrent version | PASS existing suite |

Only `isActive` and versioned deletion are supported for categories; do not invent an archived category state. Native database integrity check `ok`, no foreign-key violations. `scripts/services-browser-smoke.mjs` now exercises actual category deactivation and reactivation UI on a disposable synthetic category. [Browser and responsive audit](https://github.com/liiiiiiiit/hostel2/actions/runs/46351313448) service workflow step passed, including these new assertions.
