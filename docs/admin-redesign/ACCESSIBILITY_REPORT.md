# Accessibility review (WCAG 2.2 AA target)

Implemented: named navigation/search/collapse/expand controls, `aria-current`, group expansion and matching `aria-controls`, mobile drawer with `aria-modal`, Escape, keyboard focus containment and restoration, visible gold focus indicator, logical layout, semantic central table with headers/scope/roles, text status labels, localized empty/loading/error announcements, explicit rows-per-page label, existing accessible native dialog/confirmation. Responsive cards preserve one table DOM (no duplicate selectable rows). Existing browser preloader and skip-link patterns remain. Reduced motion is respected. Shared controls generally have 44px minimum height; checkbox and inline-link targets and customized older controls require further review.

## Token contrast (computed WCAG relative luminance)

| Pair | Light | Dark |
|---|---:|---:|
| Normal text / surface | 14.73:1 | 14.23:1 |
| Muted text / canvas | 5.74:1 | 10.27:1 |
| White / primary button | 11.93:1 | 5.36:1 |
| Selected navigation text / selected fill | 10.08:1 | 8.54:1 |
| Success badge | 6.63:1 | 7.97:1 |
| Warning badge | 6.29:1 | 8.57:1 |
| Danger badge | 7.34:1 | 9.24:1 |
| Neutral badge | 6.49:1 | 8.84:1 |
| Focus outline / surface | 4.74:1 | 8.71:1 |

Calculated color pairs are not a full rendered-audit: opacity, custom backgrounds, chart/legacy components and disabled controls have independent behavior. Existing central staging browser test reads actual computed banner colors and checks >=4.5:1 across eight language/theme combinations, in addition to full navigation and layout inspection.

## Actual regression

The first browser run (`14a9a3dc…`) timed out locating the new rows-per-page control in all three engines. The separate accessible name was made explicit (`60c4cec1…`); Firefox, WebKit and Chromium focused regressions subsequently passed on the second run. This is both a real UI naming correction and a test locator correction. Focused test exercises keyboard Tab containment, Escape and restored focus, search, persistent collapse/groups, actual headings/cell semantics, localized labels, and server page-size filtering; these are representative checks, not a blanket WCAG conformance claim. See [RESPONSIVE_TEST_RESULTS](RESPONSIVE_TEST_RESULTS.md) and [REGRESSION_TEST_RESULTS](REGRESSION_TEST_RESULTS.md) for final tested revision and results.

Further owner/manual testing: screen readers (VoiceOver/NVDA), 200–400% zoom, all editor field/error associations, physical touch target and actual on-screen keyboard behavior, conditional dialogs and all legacy component contrast. No full accessibility certification claimed.
