# Administrative data tools

| Scenario | Result |
|---|---|
| CSV and JSON directory projection export | Existing native tests pass; filtered output and audit, formula-safe CSV, redacted bearer references |
| Output limit | 1,001 matched users rejected; active-filtered 500 records exported successfully |
| Private booking report | Existing explicit acknowledgement/reason required, audited; receipt not in export registry |
| Category preview | No write until confirmed commit; CSV quoting and localized strict columns supported |
| Duplicate ID/slug in preview | Both rejected in QA21 |
| Concurrent category edit after preview | Two-row commit rejected on stale version, current row retained unchanged and second category absent |
| Audit-write failure | Existing injected isolated transactional failure test retains no partial imported row |
| Bulk archive and restore | Existing confirmed batch, stale-revision and reason validation; restored to review not public |
| Mixed module archival | Actual historical booking/application/tour booking retained; no data deletion |

Supported imports: service categories only, not generic module imports. Schema/row/byte limits retained, exact version checks at commit, no automatic bulk publication. No private production data exported. Browser downloads, preview/confirmation, archive/restore and persistent import/recovery passed in [Staging isolation CI](https://github.com/liiiiiiiit/hostel2/actions/runs/46488498674); local native result pass.
