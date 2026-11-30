# Technical SEO audit

Existing localized public route parser and public SEO projection reviewed. D22-02 red/green actual regression verifies `<h1>` localized in fa/en/ru/hy and canonical/hreflang consistent for `/lang`, `/lang/translator/` and query paths; same path normalization used by React hydration. No new canonical based on untrusted private URLs.

| Area | Native evidence |
|---|---|
| Localized routes, direct detail and refresh | Existing public route/link tests, direct pages/status including unknown 404, browser workflows PASS |
| Canonical / hreflang / x-default | New exact checks and existing root alternates; canonical excludes query/trailing slash except localized root; browser hydration assertion PASS |
| Metadata and structured data | Existing localized title, description, valid basic JSON-LD, safe rendering/escaping and single canonical/robots assertion |
| Articles | Existing real translation only, missing translation 404, public list/details and available-language alternates |
| Sitemap and robots | Existing generated sitemap with eligible public entries, private route exclusion, noindex samples/previews and staging header/site rules |
| Maps/privacy | Existing property public projection omits private entrance/contact detail; map/fallback, recommendations, comparison and saved places native/browser regressions |

SEO is not ranking prediction or live Search Console validation. Only actual submitted business translations used. Native and built HTTP tests pass; browser CI pass including focused post-hydration canonical checks and [release readiness measurements](https://github.com/liiiiiiiit/hostel2/actions/runs/46492695189) for four-language metadata and private noindex/structured-data removal. Staging and synthetic environments remain isolated.
