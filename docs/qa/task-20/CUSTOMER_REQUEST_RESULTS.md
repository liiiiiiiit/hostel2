# Customer request lifecycle QA

Synthetic guests sent consented and unconsented requests. Retry used the same request ID with the same payload. Two persisted requests and exactly one sharing relationship were observed. Provider A's dashboard had one shared request, B's normal dashboard zero, administrator had both. No identifiers or contact details included here.

| Test | Actual |
|---|---|
| New request for published service | PASS `new` receipt |
| Retry | PASS same reference; no duplicate row or sharing row |
| Without sharing consent | PASS admin-only request |
| With consent | PASS current appropriate provider sees authorized request |
| New → contacted → closed | PASS admin lifecycle |
| New → closed | PASS provider lifecycle |
| Closed → new | PASS rejected HTTP 409 after D20-01 fix |
| Repeated stale status | PASS existing version/status conflict regression |
| Tracking response | PASS exact `title`, `status`, `createdAt`; no contact/note |
| Central registry | PASS two records; closed status present |
| Database reopen | PASS both requests persisted, integrity ok |
| Listing edit / original title | PASS existing historical snapshot and idempotency regressions |

`new`, `contacted`, `closed` describe inquiries only. Neither processing nor closure confirms an appointment, payment, refund, booking or contract. No irreversible deletion introduced. Shared lifecycle reused from provider semantics, same server transitions for administrator and provider UI. The added browser closed-select regression passed in [Browser and responsive audit](https://github.com/liiiiiiiit/hostel2/actions/runs/46351313448), with consent and tracking browser evidence in [Staging isolation](https://github.com/liiiiiiiit/hostel2/actions/runs/46351313472).
