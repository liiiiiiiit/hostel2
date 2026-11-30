# Targeted accessibility checks (WCAG 2.2 AA relevant criteria)

Not a complete WCAG conformance audit. Automated and source-based checks are supplemented by actual scripted keyboard interaction in CI; no physical device, human assistive-technology or screen-reader speech testing performed. This task does not claim certification.

| Criterion / behavior | Evidence and scope |
|---|---|
| 2.1.1 Keyboard, 2.1.2 No Keyboard Trap, 2.4.3 Focus Order | Translator phrase cards native buttons; full-screen dialog native named modal; Tab/Shift+Tab contained, Escape/backdrop and close button, focus restored. Browser assertions prepared. Existing auth/nav keyboard flows. |
| 2.4.7 Focus Visible | Input no longer suppresses outline, existing global focus style; source verified. |
| 4.1.2 Name Role Value, 3.3.2 Labels | Localized input/select/swap/close names, native modal and filters `aria-pressed`, existing form labels. |
| 4.1.3 Status Messages | Translator output polite live region, busy state, localized error alert; existing loading/error views. |
| 1.4.3 Contrast | Replaced low-contrast light-mode helper text with darker existing tokens; targeted computed helper contrast >=4.5 in all four locales and themes CI. Not an all-element contrast census. |
| 1.4.4 Resize Text / 1.4.10 Reflow | Existing hero enlarged-text audit, no unintended horizontal overflow, long result wrapping/scrollable modal. 320–1920 browser matrix. |
| Reduced motion | Existing prefers-reduced-motion CSS and hero controls; focused browser opts into reduce. |

No new accessibility dependency or visual redesign. Targeted browser results pending. Manual human keyboard/screen-reading/zoom and all-page contrast review remain recommendations before a formal conformance declaration.
