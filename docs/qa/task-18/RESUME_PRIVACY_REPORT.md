# Resume, applicant and employer privacy

Commit/environment: `RECRUITMENT_QA_REPORT.md`. Defensive source inspection and ordinary authorized isolated HTTP operations only in new scenarios, together with existing automated regression assertions. No attack reproduction/probes against external or deployed targets. No real CVs, credentials or private receipts in report output.

| ID | Scenario / preconditions | Expected | Actual / evidence | Status |
|---|---|---|---|---|
| V18-01 | Ordinary employer A/B dashboard reads with different listings | Scoped jobs and only owned applicants; no unrelated private profiles | New actual A 3 applications and B 0; peer's own job only; existing employer scoping tests | PASS |
| V18-02 | Applicant submits optional consented profile/CV; employer ordinary authorized download | Exact returned bytes and private response | New synthetic PDF equals uploaded bytes; existing protected resume transport checks download policies and audit | PASS |
| V18-03 | Upload another harmless PDF and remove older one | No automatic sharing of replacement, no old attachment in owner response | New lifecycle verifies replaced file remains applicant's own; employer application no longer contains resume metadata | PASS |
| V18-04 | Revoke sharing or withdraw application | Removed optional profile and attachment; withdrawal preserves base record and cancels proposal | New revocation and existing linked application, withdrawal, protected resume tests | PASS |
| V18-05 | Account suspension, live authorization, employer scope | Stored session/permission and consent constraints respected | Existing `live sessions and employer resource ownership gate private downloads and consented profile snapshots` case ran; source review | PASS native |
| V18-06 | Employer notes/interview coordination in private records | Applicant/public state excludes staff-only notes; interview proposed distinct from confirmation | Existing pipeline and race tests; new actual ordinary applicant reads | PASS |
| V18-07 | Private document persistence and backup | Separate verified encrypted recovery preserves synthetic BLOB and relationships | Existing job-seeker/recruitment migration and backup tests executed; no deployed backup read | PASS native |
| V18-08 | Browser network response rendering and actual deployed storage | Verify no leakage in actual browser and TLS/data paths | Chromium/WebKit unavailable; deployment not tested, no snapshots | BLOCKED / NOT RUN |

### Inspected storage and boundaries

`job_seeker_documents` stores private PDF BLOBs with owner ID and byte-size/hash metadata. `account_job_applications` binds selected document and optional profile snapshot to a single application and explicit account ID. Employer resume route evaluates live permission, posting ownership (or authorized admin), current consent link and nonwithdrawn application; successful authorized access is audited. Owner download route requires account ownership. Responses use attachment and private/no-store policy. The profile itself is not a public directory. The validator restricts PDF MIME/extension, size, count, and simple content structure; this is **not** a comprehensive malware guarantee. Real-world content-scanning policy remains a separate review.

The new code does not alter resume permissions, consent, cryptographic keys or storage. Historical base application contact/name/message are retained under the established workflow (withdrawal/revocation removes optional snapshot/document, not the entire base application). Any policy for erasing those base records requires an explicit owner decision.
