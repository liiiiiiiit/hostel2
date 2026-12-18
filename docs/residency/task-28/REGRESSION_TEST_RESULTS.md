# Regression results

Verified baseline: `codex/hero-clean-controls` at `42ee0ea71973ccd3728297d2823480f9c33ac8ec`. New branch: `codex/task-28-residency-management`. Tests used temporary databases, fixture accounts, isolated media and fake inputs. No VPS or customer record was accessed.

| Command or evidence | Result |
| --- | --- |
| `npm ci --include=dev` | Passed |
| `npm run lint` | Passed |
| `npm test` | 341 passed on the residency branch. Baseline with the same loopback proxy configuration was 335 passed and 5 failed. Those five SSR checks passed after guarding staging metadata lookup in non-browser rendering. |
| `npm run build` | Passed. Vite reports the existing large-chunk advisory. |
| `npm run db:migrate` and `npm run db:check` | Passed on an isolated SQLite database, including `residency-v1` |
| `npm run release:check` | Automated checks passed against an isolated production-shaped configuration. Manual gates remain open. |
| `npm run test:isolation` and `npm run test:built` | Passed |
| `npm run test:browser`, `test:hero`, `test:providers`, `test:services`, `test:header` | Passed on Chromium |
| `npm run test:qa24-ecosystem` | Passed, including existing ecosystem persistence and recovery checks |
| `npm run release:assets` | Passed |
| `npm run test:residency` | Passed. Verified API lifecycle, isolation, legal evidence, scanner availability and rejection, retention, encrypted backup and restore. |
| `npm run test:residency-browser` | Passed on Chromium 158 and WebKit 27.2. Four languages and ten public widths, mobile dark mode, focus, applicant request, specialist navigation and central administration. |
| `npm run test:responsive` | All 3,324 measured states passed across four languages and 13 widths. Persian completed in the broader retry. Separate English, Russian and Armenian runs each reported 831 passed states. The first broad invocation had a navigation timeout while other commands rebuilt shared output. |
| `npm run test:ipad` | Passed on WebKit 27.2 with 200 form layouts and 40 date/search flows. Temporary GTK, Cairo and LZO dependencies resolved the initial launcher failure. |

Screenshots use synthetic data and include [public Persian mobile](evidence/residency-public-fa.png), [applicant confirmation](evidence/residency-applicant-confirmation.png) and [central admin catalog](evidence/residency-admin-catalog.png).
