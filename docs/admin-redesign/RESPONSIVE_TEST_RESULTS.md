# Responsive and cross-browser regression

Actual local browser binaries are unavailable; GitHub Actions runs the real Chromium, Firefox and WebKit engines in disposable environments. There is no test against a shared real VPS or production. Tests use synthetic disposable databases with external requests/delivery disabled. Physical iPhone/iPad/Android are not claimed.

`scripts/admin-redesign-browser.mjs`: actual admin login for each of FA/EN/RU/HY and light/dark, registry and overview at 13 widths (`320,360,375,390,430,640,768,820,1024,1280,1366,1440,1920`); 208 checks per engine (4 x 2 x 2 x 13). 820x1180 and 1024x768 emulate tablet portrait/landscape. Persistent group/collapse, real server pagination, keyboard drawer interaction and overflow on 375px separately checked. Screenshots use real rendering, not illustrative mockups.

`scripts/central-admin-browser-smoke.mjs`: 40 possible actual staging nav entries, all 25 central registry modules; 624 locale/theme/viewport combinations (six views x 13 widths x four languages x two themes), plus real SQL counts and central admin workflows. Additional original responsive and specialized-user workflows cover property forms, reception, finance, tours, service and rental owners. Existing WebKit iPad date and responsive search test remains in the workflow.

The initial revision passed all four existing responsive matrices, isolated staging (including 624 layouts), but the new focused three-browser test failed waiting for the page-size control. Second revision `60c4cec1fc51fd533c3c7ff93da4dda3f54549c6` made the label explicit; [browser run 47030627654](https://github.com/liiiiiiiit/hostel2/actions/runs/47030627654) confirmed the new focused checks in all three engines. The last visual refinement `226fccb9f8761db7fabc189355ef9a93e3134aee` is tracked in [browser run 47031210389](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210389) and [staging run 47031210408](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210408); see final regression results for exact conclusions.

Final code results (real engines):

| Test | Verified count | Result |
|---|---:|---|
| Chromium focused admin | 208 | PASS |
| Firefox focused admin | 208 | PASS |
| WebKit focused admin | 208 | PASS |
| Chromium central staging (six views) | 624 | PASS |
| Existing whole-app responsive, 4 languages | 3,324 (831 per language) | PASS |
| WebKit iPad search/forms | 200 layouts + 40 flows | PASS |
| Staging moderation | 72 | PASS |
| Staging permission editor | 24 | PASS |
| Staging employer / job seeker | 288 / 112 | PASS |
| Staging service provider / rental owner | 432 / 288 | PASS |

These are observed checks, not independent physical device tests; do not sum overlapping suites as unique cases. All 40 administrator tabs and all 25 central registry modules were visited by the final staging browser. Screenshots and associated run/artifact IDs: [screenshots](screenshots/README.md). Owner validation still needed on real devices.
