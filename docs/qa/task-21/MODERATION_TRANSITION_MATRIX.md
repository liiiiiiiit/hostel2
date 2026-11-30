# Moderation transition matrix

The existing allowed transitions are retained. `X` = permitted, `–` = rejected. Admin decisions only; authorization and provider re-review policy unchanged. In real data publication additionally requires completed field validation.

| From / to | Draft | Pending | Changes | Approved | Published | Rejected | Suspended | Archived |
|---|---|---|---|---|---|---|---|---|
| Draft | – | X | – | X | X | – | – | X |
| Pending | X | – | X | X | X | X | – | X |
| Changes | X | X | – | X | X | X | – | X |
| Approved | X | X | X | – | X | X | – | X |
| Published | X | X | X | – | – | X | X | X |
| Rejected | X | X | – | X | X | – | – | X |
| Suspended | – | X | – | X | X | – | – | X |
| Archived | X | X | – | – | – | – | – | – |

Actual new native test exercised all 64 from/to pairs for every module, using synthetic fully valid records and controlled isolated starting metadata. Real `moderateContent` transaction called with current version/content fingerprint. Every permitted pair asserted status, revision increment and exactly one history event; every rejected pair asserted unchanged status, revision and history. Actual totals:

| Module | Permitted | Rejected | Total |
|---|---:|---:|---:|
| Hostel | 39 | 25 | 64 |
| Rental | 39 | 25 | 64 |
| Job | 39 | 25 | 64 |
| Tour | 39 | 25 | 64 |
| Service | 39 | 25 | 64 |
| Article | 39 | 25 | 64 |
| Review | 39 | 25 | 64 |
| Total | 273 | 175 | 448 |

Existing tests also verify mandatory reasons, version/content conflicts, rollback on audit failure, scoped moderation feedback, provider edits re-review and explicit sanctions not undone by legacy editors, approval-only not publicly visible, direct pages/sitemap and separate verification. New mixed batch: published hostel/job/tour with one real reservation, one application, one tour booking; archive all, assert all three entire historical row sets exactly unchanged; restore to pending review remains nonpublic. Existing service-request archive test retained. Archived → draft/pending only; no direct publication. Exact business rules apply; no new transitions or privilege exceptions.

Observed [CI browser](https://github.com/liiiiiiiit/hostel2/actions/runs/46488498674) log confirms moderation administration queue/filter/preview, confirmed atomic bulk publication/suspension, private history, public visibility and 72 locale/theme/viewport layouts passed.
