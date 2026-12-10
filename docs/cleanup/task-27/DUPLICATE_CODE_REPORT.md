# Duplicate code report

The temporary `jscpd@4.0.5` scan of `src`, `server`, `api` and `scripts` used a minimum of seven lines and 75 tokens and reported five exact clone pairs, totaling 50 duplicated lines. The scan is a heuristic for literal similarity. Lifecycle and authorization comparisons require reading the consumers.

| Finding | Decision |
| --- | --- |
| `src/components/Header.tsx` desktop account popover and mobile header | Consolidated the four additional workspace-link blocks. Primary account and logout buttons retain context-specific styles and handlers. |
| `src/components/BookingWorkflow.tsx` and `ReceptionPanel.tsx` action runner | Same request skeleton with independent busy/notice state and separate booking/reception scopes. Retained both short call sites. |
| `scripts/ipad-search-smoke.mjs`, `responsive-smoke.mjs`, `hero-carousel-smoke.mjs` | Verified literal test setup duplicates. Kept separate engine choices, fixture options, reported results and cleanup lifecycles. |
| Marketplace dashboards, moderation and actions | Reviewed common pagination/filtering, localized status/price, uploads and request lifecycles. Kept shared formatters and domain-specific authorization, validation and state transitions. |

See [regression results](REGRESSION_TEST_RESULTS.md) for header, multi-role and browser coverage. Commit `f8ec8fb0f5ef09b929a3c83fd1da212f54e6fd04` contains the header consolidation.
