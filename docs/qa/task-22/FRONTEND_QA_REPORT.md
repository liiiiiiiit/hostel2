# TASK 22 — Frontend, accessibility, localization and SEO QA

Date: 2026-11-30 (Asia/Yerevan). Native/API PASS; browser CI pending. Base `codex/qa-task-21-central-admin-20261130`, `6ed260bd65b32aa71d627443c87b587464659876`; local tested code `5019df91d7413065b8214d1a9f2eb8e7966683d4`, remote code `e22510cae9b4b49310e24d0a63046b4718664523`, identical tree `30eda9efa19dd069bda8407c6d2ea1e6f1aa6680`. Branch `codex/qa-task-22-frontend-20261130`; standalone MASTER file not present, applied explicit task and prior isolation conventions. All tests synthetic, no VPS or production/staging mutation, no stack/schema change.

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

4 new tests/324 total native tests PASS (0 fail/skip); TypeScript, Vite build, production-mode HTML/assets check, isolation 10/10, disposable database migration/check (all flags, integrity ok, FK=0). Chromium executable unavailable locally; CI adds independent Firefox and focused Chromium checks, extended broad Chromium matrix including 1920 px, and existing WebKit iPad. Browser acceptance requires actual observed CI outcome; see companion reports. No claim of physical-device testing or whole-site WCAG certification.
