# Marketing QA — TASK 26 (2026-12-03)

Tested implementation commit on GitHub: `1ad37a498c8e862af1506ea70faeb239326f43eb`, tree `2e3bbbc64833f5ee127a8a547c51295d46c3c6b0`. Verified baseline/task-25: `12df236986e8aa702c8fd21b17a12a5e2a723e62`. All fixtures, databases, media and browser activity isolated from the owner's VPS. Node 24.22.3 locally. GitHub Actions Ubuntu runners provide actual browser engines; no physical-device claim. This document/evidence-only follow-up does not change tested code.

## Executed locally

| Command | Result |
|---|---|
| `npm run lint` | PASS (TypeScript) |
| `NODE_USE_ENV_PROXY=0 npm test` | PASS — 337, 0 failed, 0 skipped; 46.821 s |
| `npm run build` | PASS — Vite 8.3.5, 1,902 modules, build 825 ms; existing large-chunk warning |
| `npm run test:built` | PASS — production-mode HTML and 12 asset responses, runtime identity |
| `npm run test:isolation` | PASS — 10/10, 676 ms |
| `npm run release:assets` | PASS — measured sizes below |

An early implementation iteration broke server-side rendering due to a direct CSS module import; moving the styles into the existing stylesheet and guarding browser-only media-query access fixed it. The final test run above is the retest, not the failed iteration.

Six new marketing regression cases in `server/marketing.test.ts` passed:

1. UTC inclusive start/exclusive expiry, Yerevan conversion, translation fallback.
2. Real admin/public lifecycle, media references, draft privacy, priority, edit/version, pausing/archiving, restart, encrypted backup and separate recovery.
3. Authoritative percentage pricing/booking transaction, campaign eligibility, simultaneous final redemption, per-account limit, expected quote, duplicate requests, cancellation and historical amount preservation.
4. Additive migration pending detection, backup requirement and repeated migration preserving all existing rows.
5. Exact requested `Christmas Special 2026`, `XMAS2026`, 10%, 100 upper limit, one per account, 10,000 AMD minimum, selected synthetic hostel and specified placements, 20 Dec 2026 00:00 through 1 Jan 2027 00:00 exclusive Asia/Yerevan, countdown, four titles. Synthetic fixture only; no actual staging/production campaign created.
6. Selected tour advertising follows its canonical public/moderation status without inventing a tour discount.

## GitHub Actions — final implementation

| Workflow | Result / evidence |
|---|---|
| [Browser and responsive audit](https://github.com/liiiiiiiit/hostel2/actions/runs/47093480266) | PASS, all 7 jobs; Chromium, Firefox, WebKit and four responsive language jobs. Includes database migration and `db:check` on disposable runner. |
| [Staging isolation](https://github.com/liiiiiiiit/hostel2/actions/runs/47093480311) | PASS, both jobs; 337 regression cases and 10 isolation cases in CI; real synthetic staging HTTPS/Basic Auth, 47 admin navigation entries, 25 registry modules, restart and recovery; full-sized ecosystem. |
| [Persistence and recovery](https://github.com/liiiiiiiit/hostel2/actions/runs/47093480296) | PASS, 17/17; managed paths, guarded offline migration, credentials, media, restart and encrypted separate restore. |
| [Release readiness measurements](https://github.com/liiiiiiiit/hostel2/actions/runs/47093480302) | PASS; isolated release checks, production-mode CSP/runtime/metadata; no production traffic or production approval. |

All 11 jobs in these four workflows completed successfully. Final browser matrix: actual Chromium, Firefox and WebKit each completed 64 campaign public viewport/language/theme layouts (192 total), real admin wizard/creative upload/coupon association/publish/pause, homepage banner, announcement, hero and popup dismissal. Four Chromium responsive language jobs each passed 831 existing responsive states (3,324 across 13 widths). WebKit also passed 200 iPad form layouts and 40 date/search journeys. The existing TASK25 focused admin regression passed 208 states per engine. Chromium also passed existing booking/manager/provider/services/header/hero/translator regression commands. These are emulated layouts, not physical device tests. New marketing UI workflows were executed through the real admin browser; this is not exhaustive mobile wizard testing or independent WCAG certification. The separate CI database check and dependency install reported success (npm audit summary reported zero known vulnerabilities, not an absolute security guarantee).

Job identifiers for traceability: Chromium `144208213070`, Firefox `144208212665`, WebKit `144208213183`, responsive FA `144208214242`, EN `144208213120`, RU `144208213391`, HY `144208213099`, isolated staging `144208213029`, full ecosystem `144208213557`, persistence `144208213464`, release `144208212381`.

## Performance and limitations

| Asset, bytes | TASK25 baseline | TASK26 final |
|---|---:|---:|
| Initial JS | 567,988 | 595,515 |
| Initial gzip JS | 181,034 | 191,419 |
| Initial CSS | 106,735 | 113,011 |

Initial JS +4.85%, compressed +5.74%, CSS +5.88%. Four initial asset files; admin component lazy in existing administration route. Campaign countdown isolated from whole-app ticks; bounded read endpoints and no analytics traffic. These are build measurements, not measured production load capacity. The existing isolated synthetic load run passed; no new production performance guarantee.

See [screenshots](screenshots/README.md), [known limitations](KNOWN_LIMITATIONS.md), [security report](MARKETING_SECURITY_REPORT.md), and [staging instructions](MARKETING_STAGING_GUIDE_FA.md). Fixed-value/automatic discounts, independent financial engines, attribution metrics and other explicitly unsupported scope are not counted as passed. **Supported implementation: ready for staging acceptance. Full requested scope is not complete; no production approval.** Owner-controlled acceptance on their VPS remains necessary.
