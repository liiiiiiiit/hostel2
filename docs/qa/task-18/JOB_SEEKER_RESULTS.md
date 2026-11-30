# Job seeker functional results

Environment and code SHA: `RECRUITMENT_QA_REPORT.md`.

| ID | Steps and preconditions | Expected | Actual / evidence | Status |
|---|---|---|---|---|
| S18-01 | Ordinary traveler registration/login; open private seeker dashboard | Existing session permits account.self; independent profile | New second QA18 case, existing seeker API case | PASS |
| S18-02 | Save personal profile with skills, languages, experience, education, preferences, minimum salary and two employment types | Valid normalized fields saved; update version advances | Real `saveSeekerProfile`, then edit heading, original snapshot unchanged; prior normalized rows test validates duplicate skills, language/experience/education rows and stale updates | PASS |
| S18-03 | Invalid date range and parallel profile edits | Invalid/stale requests rejected; one actual update | Existing seeker API test | PASS |
| S18-04 | Upload benign original PDF, upload a new different replacement, delete original | New file retained; original shared link removed, not implicitly replaced | New second QA18 case; previous `protected resume transport` passes | PASS |
| S18-05 | Resume size/type/count/basic PDF content validation | Valid document accepted; invalid fixtures refused, count capped | Existing `job-seekers.test.ts`; new tests only use harmless generated PDF bytes | PASS native; comprehensive malware/content safety NOT RUN |
| S18-06 | Saved jobs and expired/closed listing | Retain saved history as unavailable, no automatic job application | Existing saved jobs/expiration tests | PASS |
| S18-07 | View application history after guest, account application, withdrawal and reapplication | No email-only account linkage; historic records preserved | New guest then ordinary account application; previous linked applications tests | PASS |
| S18-08 | Revoke sharing, delete private profile, remove documents | Sharing disappears, primary account and historical base application remain | New revocation and removal plus existing private profile and deletion tests | PASS |
| S18-09 | Real search, mobile profile/resume download UI and four languages | Correct actual usability, downloadable file | Locale key and backend HTTP checks pass; real Chromium unavailable | BLOCKED visual |

Profile and attachment sharing are separately selected per application. Uploading a replacement does not rewrite prior application attachment or grant access to new document. Deleting an attachment clears its links and keeps the historical application. No new resume storage service was introduced.
