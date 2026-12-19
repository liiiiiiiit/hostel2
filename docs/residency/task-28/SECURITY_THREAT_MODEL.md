# Threat model

| Threat | Technical control | Remaining review |
| --- | --- | --- |
| Cross-case ID access | Cookie session and scoped resource joins. Recheck assignment for each case read and file request. | Review platform administrator boundaries and delegated grants. |
| CSRF and automated submissions | Same-origin mutation guard, bounded schema and durable rate buckets. | Confirm TLS proxy header behavior on staging. |
| Duplicate creation and races | Unique request ID per owner, version checks, SQLite write transactions. | Exercise staging load with VPS worker configuration. |
| Malicious or misleading files | Limited MIME signatures, mandatory process scan, private storage and forced attachment. | Validate real scanner procedure, freshness and operational alerting. |
| XSS and SQL injection | React text rendering, constrained official HTTPS sources and parameterized SQL. | Accessibility and content review of all editorial inputs. |
| Staff-only notes exposed | Applicant queries filter by audience. Generic records contain catalog projection only. | Establish document-access incident review. |
| Forged official outcome | Explicit admin confirmation, case-bound accepted evidence and separate external event records. | Verify evidence provenance and authority submission permissions. |
| Disclosure during backup | Encrypted snapshots, verified private file manifest, isolated restore path. | Validate key separation, backup expiry and processor access. |
| Abuse via support or export | No residency case export from generic workflows. No document attachment external provider integration. | Establish privacy incident workflow. |

Case descriptions and staff messages are sensitive. Staff should enter operational reasons and identifiers only in audit fields. Immutable records are not a place for identity document numbers or narratives.
