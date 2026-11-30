# Targeted accessibility checks (WCAG 2.2 AA relevant criteria)

Not a complete WCAG conformance audit. Automated and source-based checks are supplemented by actual scripted keyboard interaction in CI; no physical device, human assistive-technology or screen-reader speech testing performed. This task does not claim certification.

| Criterion / behavior | Evidence and scope |
|---|---|
| 2.1.1 Keyboard, 2.1.2 No Keyboard Trap, 2.4.3 Focus Order | Translator phrase cards native buttons; full-screen dialog native named modal; Tab/Shift+Tab contained, Escape/backdrop and close button, focus restored. Chromium/Firefox assertions PASS. Existing auth/nav keyboard flows. |
| 2.4.7 Focus Visible | Input no longer suppresses outline, existing global focus style; source verified. |
| 4.1.2 Name Role Value, 3.3.2 Labels | Localized input/select/swap/close names, native modal and filters `aria-pressed`, existing form labels. |
| 4.1.3 Status Messages | Translator output polite live region, busy state, localized error alert; existing loading/error views. |
| 1.4.3 Contrast | Replaced low-contrast light-mode helper text with darker existing tokens; targeted computed helper contrast >=4.5 in all four locales and themes CI. Not an all-element contrast census. |
| 1.4.4 Resize Text / 1.4.10 Reflow | Existing hero enlarged-text audit, no unintended horizontal overflow, long result wrapping/scrollable modal. 320–1920 browser matrix. |
| Reduced motion | Existing prefers-reduced-motion CSS and hero controls; focused browser opts into reduce. |

No new accessibility dependency or visual redesign. Targeted Chromium and Firefox checks passed (80 locale/viewport/theme states each); computed contrast, modal focus/dismissal and keyboard interaction passed. Hero at 125% text across four languages/four widths and keyboard/reduced-motion behavior passed; broad Chromium 3,324 states, iPad WebKit 200 form layouts/40 flows passed. [Actual CI logs](https://github.com/liiiiiiiit/hostel2/actions/runs/46492695300). Manual human keyboard/screen-reading/zoom and all-page contrast review remain recommendations before a formal conformance declaration.
