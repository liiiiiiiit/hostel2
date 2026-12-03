# Actual before/after browser evidence

All screenshots are original browser-rendered PNG files with synthetic fixtures, not mockups or physical-device photographs. Before images are full-page Chromium snapshots from the TASK 24 baseline run; final Firefox images are viewport snapshots with a smaller disposable development fixture. Therefore record counts differ; these are layout comparisons, not fixed-pixel diffs. Staging comparisons use the matched central scenario.

## Baseline (before)

[Original TASK 24 central admin artifact, run 46920074652 / artifact 15629020177](https://github.com/liiiiiiiit/hostel2/actions/runs/46920074652/artifacts/15629020177), verified ZIP SHA-256 `9b506b6fc68ac0557c61026a73282ae761eb8fdfbeb2f65edb36bf2c2293ddd4`.

- [English desktop overview](before-en-light-1366-overview.png)
- [English desktop records](before-en-records-desktop.png)
- [Persian dark mobile overview](before-fa-dark-390-overview.png)

## Final Firefox (after)

Tested code `226fccb9f8761db7fabc189355ef9a93e3134aee`; [run 47031210389, artifact 15683467876](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210389/artifacts/15683467876). ZIP SHA-256 `8e63ee36c4852d4e2b56c4d3e81bdbf09739a769c5f27be14bbe381ae1366d65`.

- [Expanded desktop overview](firefox-en-light-1366-overview.png)
- [Icon-only desktop sidebar](firefox-en-compact.png)
- [Desktop user registry](firefox-en-records.png)
- [Persian dark mobile overview](firefox-fa-dark-390-overview.png)
- [Persian dark mobile navigation drawer](firefox-fa-drawer.png)

Other locale/theme/viewport screenshots are included in the full artifact (limited GitHub retention); actual engine assertions are recorded in regression results. The screenshots display only synthetic development or synthetic staging data.

## Final isolated staging / Chromium (after)

[Artifact 15682874162, run 47031210408](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210408/artifacts/15682874162), verified ZIP SHA-256 `ffd390538d70523342b5673fe990ca09a711900b75ff00443909d7a214adfdf2`. These use the existing TASK 24 synthetic staging scenario, providing a closer before/after comparison.

- [Overview, desktop](after-en-light-1366-overview.png), [Persian dark mobile](after-fa-dark-390-overview.png), [registry](after-en-records-desktop.png), [system health](after-en-health-desktop.png).
- Navigation snapshots: [role management](qa25-access.png), [users](qa25-records-users.png), [hostels/properties](qa25-properties.png), [reservations](qa25-bookings.png), [reception](qa25-reception.png), [rentals](qa25-records-rentals.png), [rental owners](qa25-rental-owners.png), [recruitment](qa25-jobs.png), [tours](qa25-tours.png), [services](qa25-services.png), [service providers](qa25-service-providers.png), [moderation](qa25-moderation.png), [finance](qa25-finance.png), [settings](qa25-settings.png), [health](qa25-health.png), [overview](qa25-overview.png). Navigation snapshots can show an initial/transitional data loading state; the functional tests independently waited for data and confirmed real operations.

## Final WebKit / tablet emulation

[Artifact 15684440319, run 47031210389](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210389/artifacts/15684440319), ZIP SHA-256 `6468ca014748de7460ede98d95dae40065472d24cfb612e81eb601c7a0d23642`. [820px Persian/dark](webkit-fa-dark-820-overview.png) and [820px English/light](webkit-en-light-820-overview.png). Real WebKit on Linux, iPad viewport emulation; not a physical iPad.

[Full Chromium browser artifact](https://github.com/liiiiiiiit/hostel2/actions/runs/47031210389/artifacts/15683478155) includes the 208 focused Chromium checks' screenshots in `task-25/` and existing workflow evidence. All 30 selected PNGs stored here are unchanged bytes extracted from the original artifact ZIPs.
