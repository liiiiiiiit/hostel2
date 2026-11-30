# Employer and administrator recruitment management

Commit and isolation: `RECRUITMENT_QA_REPORT.md`. All listed native regressions executed in final `npm test`.

| ID | Preconditions / execution | Expected | Actual / test | Status |
|---|---|---|---|---|
| E18-01 | Administrator creates two distinct employer accounts; normal login | Existing provider credentials and user IDs, independent organizations | Fresh employer fixtures in `recruitment.test.ts`, `api.test.ts` provider creation | PASS |
| E18-02 | Edit own organization, stale version, proper details | Stored versioned organization and rejected stale edit | Existing organization/draft case | PASS |
| E18-03 | Create draft with partial information; complete fields and submit | Incomplete draft not public, pending requires content; accepted data retained | Existing draft/save/approval cases; job salary tests (daily/nullable) and salary/period schema inspected | PASS; all salary permutations NOT RUN |
| E18-04 | Admin approves without publication, publishes, requests changes, suspends and archives | Correct public state and management label; pending count excludes sanctions; archived filter exact | Actual new QA18 first case, pre-fix FAIL then PASS. Existing rejected/unapproved and expiration cases | PASS after fix |
| E18-05 | Employer edits/renews listing after applications; closes | Public withdrawn, renewal requests re-review, history unchanged | New lifecycle (3 persisted applications); prior expiration and renewal test; old and new `job_postings` version guarded | PASS |
| E18-06 | 13 applications, Unicode applicant search, page 1/2 and stats; distinct employer | Correct totals (13), page rows 10 and 3, one Unicode result, separate ownership | Existing Unicode/pagination case; new owner A=3, B=0, admin filtered A=3; SQL count=3 | PASS |
| E18-07 | Admin sees authorized organization/records and moderates listing | Same authoritative records; no extra employer or inquiry created | Actual admin owner-filter query and moderation in both new scenarios, existing central moderation cases | PASS |
| E18-08 | Archived listing, existing historical applicant | No public listing, archival filter available, historical record remains | New case: archive while one application exists; `publication=archived` returns one job and one historic application | PASS |
| E18-09 | Employer dashboard and central admin layouts, create/edit form, applicant cards, filters and mobile | Accurate visual output | Source and TypeScript verified, actual Playwright engine did not start | BLOCKED |

The legacy API retains its four publication input values; existing approval action still publishes as its established workflow. The **management output** differentiates `approved` (published in legacy UI), `approved_unpublished` (admin approved only), `changes_requested`, `suspended`, `archived` and existing other states. Central moderation remains the owner of approval/publication and sanctions. No DB migration required. Employer close retains applications; separate archival operation exists in central moderation, not a new employer-only state mutation.
