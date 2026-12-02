# Consolidated defects and release risks — Tasks13–24

Original evidence (including initial rejected runs) remains in linked reports; no historical files overwritten. Current native suite re-executes established regressions; browser-specific retests use current CI ledger. A prior static risk is not automatically a demonstrable vulnerability, and operational gates are not marked fixed by source tests.

| Original ID / priority | Original evidence and root cause | Corrective change / regression / disposition |
|---|---|---|
| [T13-F01](../task-13/DEFECT_REGISTER.md) High environment | Missing browser engines, gates stopped before assertions | Actual Task22/23 CI Chromium/Firefox/WebKit pass; fresh Task24 CI. Local binary not required for CI. Physical devices open. |
| T13-F02 High process risk | Older scripts inherited runtime/dotenv settings | Explicit temp fixture and clean env for new large harness; guarded CI staging root; isolation 10/10 and preview disabled, existing older scripts remain CI-only, no live use. |
| T13-F03 Medium → QA24-01 | Guest account fallback omitted jobs/tours in normal home; static comparison red again | Shared `renderHome` call; `startup.test.ts` new populated home/fallback test red→green. PASS. |
| T13-F04 Low → QA24-02 | RU/HY skip link rendered English; four-locale expected text failed in RU | `utilityText` four locales; focused static red→green and CI label assertion. PASS native. |
| T13-F05 Low observation → QA24-03 | Storage-failure banner bilingual FA/EN regardless of locale, source confirmed | Shared four-locale text and explicit readable text color; focused Chromium/Firefox storage-write failure simulation. No data write policy change. |
| T13-F06/F07 Medium | Bundle >500kB and full catalogue/legacy arrays | Task23 measurement and batching; payload/latency remains known risk (see performance acceptance). Not claimed fixed fully. |
| T13-F08/F09 Medium | Legacy action callers and logical/historical references | Retained compatible actions/data; native migration/provider orphan regressions and current full recovery pass. Actual historical deployed data still unverified. |
| T13-F10 High production gate | MFA, owner, VPS and actual recovery evidence unavailable | OPEN; owner checklist, preflight still productionApproved=false. |
| T13-F11 Low | README described three slides; actual six | QA24 README corrected, six-slide hero CI; dated historical reports retained. |
| T13-F12 Medium integrations | External notifications, translator, media, mapping/certs require real config | Mock/offline isolated checks; real services and owner environment open. |
| T13-F13 collaboration | Git auth failure in early audit | Remote Task14–23 evidence published, QA24 draft PR #28, explicit QA branch preview protection added. No deployment. |
| [T14-D01 High](../task-14/CONCURRENCY_REPORT.md) | Busy timeout left local writer unusable after conflict | Fresh writer connection after failed transaction; focused real separate-process lock and recovery native test re-executed; timeout 5,047ms, no partial mutation. PASS. T14-R01 browser gate CI, R02/03/04 actual storage, historical and remote limits retained. |
| [S15-01 Medium](../task-15/SECURITY_REMEDIATION_REPORT.md) | Public reviewer metadata wider than UI needs | Minimized public projection, normal privacy regression retained/pass. No penetration claim. |
| S15-02 Low | Uniform API headers missing on alias/environment | Common middleware/noindex, routine HTTP regression, release/browser. PASS native. |
| S15-03 High; S15-06 High | Administrator MFA absent/actual host not assessed | OPEN release blockers; no assumed external control. Branch guard correction (different ID reuse in remediation report) retained. |
| S15-04/05/07/08 Medium; S15-09 High gate | Password/registration policy, private data retention, media scanning, independent review | No claim closed; browser CI closes engine-availability subset only. Actual operations/independent defensive security owner-gated. |
| [D16-01 High](../task-16/HOSTEL_QA_REPORT.md) | Overdue occupied physical unit could be included in maintenance window; effective inventory mismatch | Unified effective inventory; `task16-hostel.test.ts` real ordinary lifecycle, fresh pass. |
| D16-02 Medium | Reception list excluded overdue checked-in guest based on scheduled bounds | Shared effective date/active-card filter; existing browser receipt/checkout regression and native checks. R16-01 bundle warning retained; R16-02 engine gate CI; R16-03 structured payment method limitation retained. |
| [D17-01 Medium](../task-17/RENTAL_FUNCTIONAL_QA.md) | Invalid contact could be saved | Shared contact validation; actual native valid/invalid field checks pass. |
| D17-02 High | Identical concurrent request got two receipts | Stable client key, guarded server-private retry metadata, transaction returns same receipt; existing retry and restart test pass. Legacy unkeyed compatibility limitation retained (R17-01); actual deployed migration guarded (R17-03). |
| D17-03 Medium | Admin could skip inquiry transition | Shared transition graph and valid editor actions; native legal transitions pass. |
| [D18-01 Medium](../task-18/RECRUITMENT_QA_REPORT.md) | Legacy field collapsed moderation states, misleading publication | Canonical projection, language/filter labels; HTTP status regression pass, real accepted applicant workflow. Separate owner archive not supported (R18-02); engine gate CI. |
| [D19-01 Medium](../task-19/TOUR_FUNCTIONAL_QA.md) | Raw publication flag mislabeled review states | Canonical localized badge; existing native all eight states regression pass. |
| D19-02 Medium | Admin-projected tours not consistently filtered by existing public eligibility | Shared `publiclyVisible` projection, ordinary guest/admin visibility regression pass. |
| [D20-01 Medium](../task-20/SERVICES_FUNCTIONAL_QA.md) | Closed admin request reopened against provider policy | Shared terminal transition graph, native legal/invalid status test pass. |
| D20-02 Medium | Inactive category/owner visibility differs among summary/home/detail | Public eligibility projection and inactive assigned category display; native and directory/provider UI regressions. |
| [D21-01](../task-21/CENTRAL_ADMIN_QA.md) | One stale receipt made all backup health unavailable | Per-receipt validation preserves valid count; native retest. Receipt alone not recoverability. |
| D21-02 | Legacy drafts / unapproved tours inconsistent queue vs registry | Shared status SQL; native retest. |
| D21-03 | General cases reused previously selected target | Clear target on general navigation, existing real central admin browser assertion. |
| [D22-01](../task-22/FRONTEND_QA_REPORT.md) | Translator network/invalid JSON error, no deadline | Bounded client abort/localized fallback, native and focused mocked browser. |
| D22-02 | SSR labels and canonical/hreflang mismatch | Existing localized titles/path normalization and hydration test, native+browser. |
| D22-03 | Dialog semantics/focus/keyboard and labels | Named native dialog, phrase buttons, focus return, real browser. |
| D22-04 | Contrast and focus style | Contrast tokens/visible focus and live result; targeted actual browser, not WCAG certification. |
| [QA23-01](../task-23/DATABASE_QUERY_ANALYSIS.md) | Repeated owner lookups (250) | Batch only authorized IDs, 250→2, bounded query count and flags native retest; large latency risk remains. |
| [Task23 dependency gate](../task-23/RELIABILITY_REPORT.md) High/Critical audit | Initial CI flagged two transitive packages | Lockfile refresh, standard npm audit zero; fresh Task24 audit zero. Current advisory snapshot not permanent security certification. |

QA24 first extended run stopped at early review because the agreed checkout day was in the future. This is established business validation, not a defect to bypass. Verified expected rejection, separate historical review approved, current large flow re-executed. No unresolved reproduced data/finance/auth defect in executed regression scope; HIGH **operational** gates remain open and block production approval. Browser/staging details in [regression ledger](REGRESSION_TEST_RESULTS.md).
