# TASK 22 — Frontend, accessibility, localization and SEO QA

Date: 2026-11-30 (Asia/Yerevan). Native/API and all seven browser CI jobs PASS. Base `codex/qa-task-21-central-admin-20261130`, `6ed260bd65b32aa71d627443c87b587464659876`; local tested code `5019df91d7413065b8214d1a9f2eb8e7966683d4`, remote code `e22510cae9b4b49310e24d0a63046b4718664523`, identical tree `30eda9efa19dd069bda8407c6d2ea1e6f1aa6680`. Branch `codex/qa-task-22-frontend-20261130`; standalone MASTER file not present, applied explicit task and prior isolation conventions. All tests synthetic, no VPS or production/staging mutation, no stack/schema change.

## Inventory and coverage

| Area | Actual implementation and verification scope |
|---|---|
| Public catalog | Home, hostels/detail, rentals/detail, jobs, tours, services/detail, recommendations, guide/article detail, translator, about/contact/rules/privacy; existing browser/domain suites and expanded responsive routes |
| Account and private | Auth modal, account action, saved/comparison, traveler account, booking/rental/service tracking; existing native/private browser flows |
| Management | Admin, manager, employer, job seeker, tour, rental owner, service provider; actual isolated CI staging scripts established in prior QA tasks |
| Shared UI | Header, language, theme, preloader, hero and listing carousel, gallery, maps, forms, buttons, error/loading and navigation |

## Confirmed findings and revisions

| ID | Defect | Action |
|---|---|---|
| D22-01 | Unavailable/malformed network responses bypassed localized error text; client request had no explicit deadline. Red regression. | Bounded 15s client request with abort and localized transport/parse fallback; preserves valid localized server errors. New red→green native test, simulated network failure in browser. |
| D22-02 | SSR list/static headings used English route identifiers, and canonical and hreflang disagreed on trailing slashes; hydrated metadata used raw pathname. Red regression. | Existing localized section labels for SSR heading, shared canonical path normalization for server and client. New four-language test and actual hydration assertion. |
| D22-03 | Translator large-text modal lacked native dialog semantics, Escape/outside dismissal, accessible close name and bounded focus. Phrase cards were mouse-only divs, category labels and language controls partly English. Source inspection. | Native dialog with accessible name, keyboard wrapping, focus restoration, backdrop dismissal and long text wrapping; semantic phrase buttons, active filters, local labels and correct Armenian/Farsi pair. No redesign. |
| D22-04 | Translator small slate-400 text and suppressed input outline reduced light-mode readability and focus visibility. Source inspection. | Darker existing slate color tokens and visible focus, output live region. Actual targeted WCAG-related contrast assertion prepared. |

## Local execution

4 new tests/324 total native tests PASS (0 fail/skip); TypeScript, Vite build, production-mode HTML/assets check, isolation 10/10, disposable database migration/check (all flags, integrity ok, FK=0). Chromium executable unavailable locally; actual Chromium, Firefox and WebKit executed successfully on GitHub Actions. No claim of physical-device testing or whole-site WCAG certification.

## Observed CI evidence

Tested remote revision `1bca94a5c8372d83aaf0cce81b8758f2a651d1ff` (subsequent evidence-only documentation/screenshots do not alter product code). [Draft PR #26](https://github.com/liiiiiiiit/hostel2/pull/26).

| Workflow | Observed result |
|---|---|
| [Browser and responsive audit](https://github.com/liiiiiiiit/hostel2/actions/runs/46492695300) | 7/7 jobs PASS: Chromium main, Firefox focused, four responsive language jobs, WebKit iPad. Broad matrix 3,324 states; focused 80+80; iPad 200 layouts/40 flows. |
| [Persistence and recovery](https://github.com/liiiiiiiit/hostel2/actions/runs/46492695355) | PASS, 17 native checks and WAL-safe relocation, login/session/media after rebuild and restart, encrypted backup/recovery. |
| [Release readiness measurements](https://github.com/liiiiiiiit/hostel2/actions/runs/46492695189) | PASS, production-mode CSP/actual scripts, four-language metadata, hashed assets, auth dialog/private metadata and health. |
| [Staging isolation](https://github.com/liiiiiiiit/hostel2/actions/runs/46492695385) | PASS actual isolated HTTPS proxy/server, synthetic ecosystem, restart/recovery; five-role dashboard variants 40, RBAC editor 24, job seeker 112, employer 288, moderation 72, central admin 432, service provider 432, rental owner 288. All 37 central admin menu entries and 25 registries. |

Chromium logs also confirm existing admin/provider/restart workflows, 176 service directory/detail layouts, retry/unpublication, 112 header layouts, touch menu at 980px, and all six hero slides at 125% text in four languages including keyboard/swipe/reduced motion and CTA routes. See the matrix and screenshot index for scope and evidence. Limited coverage of all private routes outside their existing workflows remains; not equivalent to exhaustive manual acceptance of every possible interaction.
