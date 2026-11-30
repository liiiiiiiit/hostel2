# Translator verification

| From / to | fa | en | ru | hy |
|---|---|---|---|---|
| fa | same language | PASS | PASS | PASS |
| en | PASS | same language | PASS | PASS |
| ru | PASS | PASS | same language | PASS |
| hy | PASS | PASS | PASS | same language |

All 12 distinct pairs pass native offline exact dictionary (no network), and all 12 pass server provider adapter with an explicit mock response; these are not evidence of real external translation quality. Native script detection, auto dictionary, empty input, >2000 validation, ordinary text not replaced by substring, response/error sanitation, missing credentials, restricted staging rejection, existing API rate limit tests pass. Client request has 15s deadline (abort signal), localized handling of network rejection, mocked deadline error and malformed/HTML response; actual external provider SDK existing timeout is 12s. No external translation/credentials enabled in staging; no real provider called.

Actual focused browser assertions PASS in Chromium and Firefox (80 states per engine): Enter (ordinary text), keyboard phrase selection, copy via explicitly mocked clipboard integration, named dialog focus/dismissal/restore, long mock result, failed network request, dark/light, active language change and mobile/desktop widths. No uncaught errors in these focused flows. [Actual CI logs](https://github.com/liiiiiiiit/hostel2/actions/runs/46492695300). Clipboard mock verifies client integration, not OS clipboard permission on real phones. Provider accuracy, physical-device clipboard and live timeout under actual external outage not certified.
