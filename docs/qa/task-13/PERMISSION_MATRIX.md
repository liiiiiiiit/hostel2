# Permission matrix — Task 13

Source authority: `src/utils/authorization.ts` (`permissions`, `rolePermissions`, `can`, `managesHostel`, `ownsResource`), `server/action-authorization.ts`, `server/authorization.ts`, scoped repository and resource-specific domain services. This is a defensive map of expected policy, not live access verification. Native permission/ownership fixtures passed in the audit suite; browser role journeys remain blocked.

## Identity model

There are **five persisted primary roles**, not eight separate account tables: `admin`, `hostel_manager`, `traveler`, `job_provider`, `tour_provider`. Job seeker is an account-owned profile. Rental owner and service provider are supplemental capabilities attached to existing active identities. Historical provider roles may augment current permissions through server-hydrated `legacyProviderRoles`. Admin can hold every vocabulary permission; provider/owner-specific dashboards may still require an actual owner row and assignment. A suspended/inactive identity receives no capabilities. A browser flag is not a grant.

| Permission | Admin | Hostel manager | Traveler | Job provider | Tour provider | Supplemental grant / constraint |
| --- | --- | --- | --- | --- | --- | --- |
| account.self | yes | yes | yes | yes | yes | Only active account, own records |
| platform.admin | yes | no | no | no | no | Central management and moderation |
| accounts.assign | yes | no | no | no | no | Reviewed provisioning and capability changes |
| hostels.manage | yes | yes | no | no | no | Assigned hostel(s), admin scope |
| jobs.manage | yes | no | no | yes | no | Active legacy job capability may coexist; owned postings |
| tours.manage | yes | no | no | no | yes | Active legacy tour capability may coexist; owned tours |
| services.manage | yes | no | no | no | no | Admin service directory / taxonomy |
| services.provide | yes* | no* | no* | no* | no* | *An explicitly authorized service-provider identity gains the capability; actual listing ownership still required |
| media.manage | yes | no | no | no | no | Owner/provider upload APIs have separate scoped controls |
| rentals.manage | yes* | no* | no* | no* | no* | *An explicitly authorized rental-owner identity gains the capability; actual property ownership still required |

Guests have none of the ten permissions; public actions are explicit entry policies, not unrestricted private-data access. `account.self` covers job seeker and account actions independently of primary role. `requireLivePermission` refreshes authoritative identity on sensitive SQL modules. Admin account changes revoke outstanding sessions/token access under the existing business rule; account identity must not be duplicated.

## Resource-level matrix

| Resource / operation | Visitor / unrelated account | Matching account or receipt | Matching manager/provider | Administrator / operator |
| --- | --- | --- | --- | --- |
| Public published property/job/tour/service/article/review catalog | read published eligible projection | same | same + own scoped drafts in dashboard | public and admin projections |
| Traveler registration / login | permitted entry with validated inputs | own profile and account actions | own profile | own profile; administrative accounts via existing provisioning |
| Session/account role changes | none | own security settings | own settings, no self-grant | accounts.assign for reviewed role/grant management |
| Hostel reservations / capacity and reception | guest creates eligible booking | own booking or verified private receipt, permitted change/cancel/support | assigned hostel only | all authorized hostels |
| Hostels property editor | none | none | scoped operational location/arrival/capacity and existing permitted lifecycle paths | full editor, verification and moderation |
| Financial operations | no private ledger | own booking agreement, not staff finance | assigned property reception entries | authorized admin scope, reports and settlement |
| Rental inquiry | create eligible inquiry; no general private contact read | receipt progress | current rental owner with inquiry-specific consent | admin scope and status |
| Rental listing | published view only | no edit without explicit capability | assigned owner edits own draft, availability, submit; no business verification approval | accounts.assign, moderation, existing property editor |
| Job application | submit to eligible open listing | receipt or linked account and own profile/CV consent | own posting's applications, reviewed pipeline | admin scope/oversight |
| Job seeker documents | none | own private CV metadata/content and sharing choice | only authorized consented applicant documents for owned posting | scoped administered report/workflow; not public export |
| Job posting | public published only | saved eligible jobs | job provider owns posting and recruitment lifecycle | moderation/central oversight |
| Tour booking | submit for eligible tour | restricted receipt status | owned-tour passenger/request management | authorized administration |
| Tour listing | public eligible only | same | tour provider owns listing lifecycle | approval and administrative operations |
| Services request | create eligible request | restricted receipt status | current linked provider only with request consent | administrator service request management |
| Service directory / taxonomy | public active eligible only | same | assigned provider own business/listing draft and feedback | admin taxonomy, directory, verification/moderation |
| Review eligibility | cannot review arbitrary stay | eligible completed booking and receipt | no override of review eligibility | moderate, not fabricate stay |
| Coupon | check known code on eligible quote | redeem through booking validation | ordinary booking rules | create/toggle/delete where allowed |
| Saved places and comparison | guest local only | own saved_places sync; compare local | own account state | no need for cross-user favorites management |
| Articles / translations | published actual translation | same | no article management permission | save/delete and moderation |
| Media | read registered listing images | public images, private CV separately scoped | rental/service owner upload/removal only for owned listing, referenced media retained | media.manage and central removal queue |
| Central records/cases, exports/import, audit/health | none | none | none | platform.admin, reviewed/versioned operations |
| Notifications | receive intended delivery only | own booking/account notices | manager receives scoped alerts | admin/manual retry; worker authenticated/configured |
| Backup and recovery | none | none | none | server operator with validated paths/config; central health is observation, not unrestricted restore |
| Demo batches | none | none | none | active admin plus explicit staging/testing enablement, marker/resources, provenance; not production |

## Action-policy completeness (observed)

Dynamic inspection of exported `schemas` and `actionPolicies` reported 112 actions; zero missing policies and zero extra policies. Counts:

| Policy | Count |
| --- | ---: |
| public | 23 |
| account.self | 13 |
| platform.admin | 30 |
| accounts.assign | 7 |
| hostels.manage | 14 |
| jobs.manage | 10 |
| tours.manage | 3 |
| services.manage | 5 |
| services.provide | 3 |
| rentals.manage | 4 |

`media.manage` is checked in a separate raw upload/delete route, not a central JSON action policy. All 112 action names/handlers are independently listed in the API inventory. Dedicated routes have their own guards as described there. Policy registration completeness is necessary but insufficient: audit the application behavior for resource scoping, publication, history, consent, and state changes in the subsequent module tasks.

## Test status and limitations

- Executed native tests include `server/authorization.test.ts`, `api.test.ts`, `rental-owners.test.ts`, `service-providers.test.ts`, `recruitment.test.ts`, `job-seekers.test.ts`, `moderation.test.ts`, `central-admin.test.ts` and `environment.test.ts`. These exercise real disposable DB/API and explicit permission expectations, plus static vocabulary checks.
- Browser role switching, real deployment identity/account separation, operator backup acceptance, admin MFA/compensating control remain not independently established. Neither production nor staging received requests or changes during audit.
- Do not infer an exploit or complete security certification from this matrix; review and harden controls defensively with owner-approved environments and ordinary regression tests.
