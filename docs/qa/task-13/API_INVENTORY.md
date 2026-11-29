# API inventory — Task 13

Source: `server/api.ts`, `server/action-authorization.ts`, mounted route modules and `api/app.ts`. **112** schema-registered actions, **112** policy registrations; no missing or extra policies. Generated action catalog from runtime-loaded schema and policy objects, without initializing a database or sending network requests. Frontend references are static AST matches (literal action names or direct typed ApiStore calls); they establish a connection candidate, not runtime UI proof. See [feature inventory](FEATURE_INVENTORY.md) and [permission matrix](PERMISSION_MATRIX.md) for resource scoping.

## Transport and contract

The VPS starts Express in `server/dev.ts`; both `/api` and `/api/app` accept the central state GET and action POST. POST accepts the allowlisted action plus arguments validated by Zod. Dispatches use a scoped database transaction, central action policy and module-specific business/ownership checks. ApiStore reads the returned state and queues actions; the newer private dashboards also use dedicated GETs and raw media/document routes. A public action policy is only a top-level entry policy; receipt/account checks still apply. No credential values, receipt examples or test payloads are included.

## HTTP route inventory

| Method | Route (on VPS) | Responsibility | Authoritative guard/source |
| --- | --- | --- | --- |
| GET | `/api/environment` | Environment and demo availability | Public; api.ts |
| GET | `/api/health` | Minimal DB connectivity | Public; api.ts |
| GET | `/api`, `/api/app` | Public/scoped client state, private booking/rental tracking, central vs legacy admin projection | Session and resource-scoped repository; api.ts / repository.ts |
| POST | `/api`, `/api/app` | Action dispatch (catalog below) | Schema + policy + domain resource checks; api.ts |
| GET | `/api[ /app ]?media=...` | Local stored image | Registered local media lookup; api.ts (notation indicates both API aliases) |
| POST | `/api[ /app ]?upload=...` | Upload optimized public listing imagery | media.manage; api.ts |
| POST | `/api[ /app ]?deleteMedia=...` | Queue unreferenced image deletion | media.manage; api.ts |
| GET | `/api[ /app ]?worker=notifications` | Scheduled work | Configured scheduler authentication; api.ts |
| GET | `/api/admin/account-access` | Account-access page and events | accounts.assign; authorization.ts |
| GET | `/api/admin/moderation` | Moderation queue and filters | platform.admin; moderation.ts |
| GET | `/api/admin/moderation/history` | Moderation history | platform.admin; moderation.ts |
| GET | `/api/rental-owner` | Scoped owned properties / inquiries | rentals.manage + live owner; rental-owners.ts |
| GET | `/api/admin/rental-owners` | Owner accounts and assignment | accounts.assign; rental-owners.ts |
| POST | `/api/rental-owner/media` | Owned rental image add/remove | Live ownership, rental-owner-routes.ts |
| GET | `/api/recruitment` | Employer workflow | jobs.manage + posting owner; recruitment.ts |
| GET | `/api/job-seeker` | Own profile, saved jobs, applications/doc metadata | account.self; job-seekers.ts |
| POST | `/api/job-seeker/documents` | CV upload | account.self; job-seeker-routes.ts |
| GET | `/api/job-seeker/documents/:id` | Own CV download | account.self + owner; job-seeker-routes.ts |
| GET | `/api/job-applications/:id/resume` | Consented application CV | jobs.manage + posting owner/admin, active consent; job-seeker-routes.ts |
| GET | `/api/admin/central/records` | 25 registry projections, search and pagination | platform.admin; central-admin-routes.ts |
| GET | `/api/admin/central/summary` | Real SQL summaries | platform.admin |
| GET | `/api/admin/central/cases` | Support/operational cases | platform.admin |
| GET | `/api/admin/central/health` | Operational observations | platform.admin |
| GET | `/api/service-provider` | Provider business/listings/requests | services.provide + live ownership; service-provider-routes.ts |
| GET | `/api/admin/service-providers` | Provider assignment | accounts.assign; service-providers.ts |
| POST | `/api/service-provider/media` | Service-provider image add/remove | Live ownership; service-provider-routes.ts |
| GET | `/api/service-requests/:reference` | Restricted receipt progress | Private receipt; service-provider-routes.ts |
| GET | `/api/service-categories` | Active service taxonomy/cities | Public; service-routes.ts |
| GET | `/api/services` | Filtered/paginated public service listings | Published/visible; service-routes.ts |
| GET | `/api/services/:slug` | Service detail | Published/visible; service-routes.ts |
| POST | `/api/services/:id/request` | Request alias | requestService (public, listing validation) |
| GET | `/api/admin/services` | Administrative service directory | services.manage |
| POST | `/api/admin/services` | Create/update service | saveService |
| PUT | `/api/admin/services/:id` | Update service | saveService |
| DELETE | `/api/admin/services/:id` | Delete eligible service/version | deleteService |
| GET | `/api/admin/service-categories` | Administrative category directory | services.manage |
| POST | `/api/admin/service-categories` | Save category | saveServiceCategory |
| PUT | `/api/admin/service-categories/:id` | Update category | saveServiceCategory |
| DELETE | `/api/admin/service-categories/:id` | Delete eligible category/version | deleteServiceCategory |
| GET | `/api/admin/service-requests` | Administrative request list | services.manage |
| PATCH | `/api/admin/service-requests/:id` | Request status | updateServiceRequest |
| GET/POST | `/api/demo` | Batch listing, generate, inspect, validate, import, cleanup | Enabled only in isolated staging/test demo context + active admin + provenance checks; demo/routes.ts |
| GET | `/`, `/:lang/...`, `/robots.txt`, `/sitemap.xml` | Localized HTML/SEO, indexing rules | public-pages.ts, dev.ts, service-pages.ts |
| GET | `/services`, `/services/:slug` | Legacy redirect to Persian public URL | dev.ts |
| GET | `/index.html` | Production alias redirect; special staging handling | dev.ts |
| GET | Built assets and fallback SPA | Static files and private/noindex fallback | dev.ts |

The Vercel-compatible `api/app.ts` also dispatches rewritten service/public paths according to `vercel.json`. Without configured persistent DB it uses explicitly read-only preview state; writes are unavailable. That is an alternate compatibility model, not a claim that current VPS uses Vercel.

## Exact central action catalog

| Action | Top-level policy | Handler | Frontend reference candidates (under src/) |
| --- | --- | --- | --- |
| `acceptBookingChange` | `public` | operations.ts / operate | `components/BookingWorkflow.tsx` |
| `addCoupon` | `platform.admin` | domain.ts / Store.addCoupon | `views/AdminPanelView.tsx` |
| `adminApplyBulk` | `platform.admin` | central-admin.ts / centralAdminAction | `components/admin/CentralAdminRecords.tsx` |
| `adminCommitImport` | `platform.admin` | central-admin.ts / centralAdminAction | `components/admin/CentralAdminRecords.tsx` |
| `adminCreateCase` | `platform.admin` | central-admin.ts / centralAdminAction | `components/admin/CentralAdminCases.tsx` |
| `adminDeleteMedia` | `platform.admin` | central-admin.ts / centralAdminAction | `components/admin/CentralAdminRecords.tsx` |
| `adminExport` | `platform.admin` | central-admin.ts / centralAdminAction | `components/admin/CentralAdminRecords.tsx` |
| `adminPrepareBulk` | `platform.admin` | central-admin.ts / centralAdminAction | `components/admin/CentralAdminRecords.tsx` |
| `adminPreviewImport` | `platform.admin` | central-admin.ts / centralAdminAction | `components/admin/CentralAdminRecords.tsx` |
| `adminReadActivity` | `platform.admin` | central-admin.ts / centralAdminAction | `components/admin/CentralAdminOverview.tsx` |
| `adminRecordPrivateReport` | `platform.admin` | central-admin.ts / centralAdminAction | `views/AdminPanelView.tsx` |
| `adminResolveCase` | `platform.admin` | central-admin.ts / centralAdminAction | `components/admin/CentralAdminCases.tsx` |
| `applyBookingChange` | `hostels.manage` | operations.ts / operate | `components/BookingWorkflow.tsx` |
| `applyForJob` | `public` | job-applications.ts / applyForJob | `components/JobApplications.tsx` |
| `assignRentalOwner` | `accounts.assign` | rental-owners.ts / rentalOwnerAction | `components/RentalOwnersAdmin.tsx` |
| `assignServiceProvider` | `accounts.assign` | service-providers.ts / serviceProviderAction | `components/ServiceProvidersAdmin.tsx` |
| `assignUnits` | `hostels.manage` | operations.ts / operate | `components/BookingWorkflow.tsx` |
| `blockUnits` | `hostels.manage` | operations.ts / operate | `components/ReceptionPanel.tsx` |
| `bookTour` | `public` | tour-bookings.ts / bookTour | `components/TourBookings.tsx` |
| `cancelBookingByGuest` | `public` | domain.ts / Store.cancelBookingByGuest | `views/BookingTrackingView.tsx` |
| `changePassword` | `account.self` | accounts.ts / accountAction | `components/AccountSettings.tsx` |
| `changeTourBooking` | `tours.manage` | tour-bookings.ts / changeTourBooking | `components/TourBookings.tsx` |
| `checkCoupon` | `public` | api.ts / utils/pricing.validateCoupon | `views/HostelDetailView.tsx` |
| `claimGuestBooking` | `account.self` | operations.ts / operate | `components/AccountSettings.tsx` |
| `closeRecruitmentJob` | `jobs.manage` | recruitment.ts / recruitmentAction | `views/RecruitmentView.tsx` |
| `createBooking` | `public` | domain.ts / Store.createBooking | `views/HostelDetailView.tsx` |
| `createHostelManager` | `platform.admin` | domain.ts / Store.createHostelManager | `views/AdminPanelView.tsx` |
| `createRentalInquiry` | `public` | domain.ts / Store.createRentalInquiry | `views/RentalDetailView.tsx` |
| `createSupportThread` | `public` | operations.ts / operate | `components/BookingWorkflow.tsx` |
| `deleteArticle` | `platform.admin` | domain.ts / Store.deleteArticle | `components/admin/AdminArticles.tsx` |
| `deleteCoupon` | `platform.admin` | domain.ts / Store.deleteCoupon | `views/AdminPanelView.tsx` |
| `deleteJob` | `jobs.manage` | job-postings.ts / deleteJob | `views/RecruitmentView.tsx` |
| `deleteSeekerDocument` | `account.self` | job-seekers.ts / seekerAction | `views/JobSeekerView.tsx` |
| `deleteSeekerProfile` | `account.self` | job-seekers.ts / seekerAction | `views/JobSeekerView.tsx` |
| `deleteService` | `services.manage` | services.ts / serviceAction | `components/ServicesAdmin.tsx` |
| `deleteServiceCategory` | `services.manage` | services.ts / serviceAction | `components/ServicesAdmin.tsx` |
| `deleteTour` | `tours.manage` | tours.ts / deleteTour | `views/ToursView.tsx` |
| `finishRecruitmentInterview` | `jobs.manage` | recruitment.ts / recruitmentAction | `views/RecruitmentView.tsx` |
| `grantRentalOwner` | `accounts.assign` | rental-owners.ts / rentalOwnerAction | `components/RentalOwnersAdmin.tsx` |
| `grantServiceProvider` | `accounts.assign` | service-providers.ts / serviceProviderAction | `components/ServiceProvidersAdmin.tsx` |
| `login` | `public` | api.ts / verifyPassword | `views/AuthModal.tsx` |
| `logout` | `public` | api.ts / session removal | `App.tsx` |
| `logoutAll` | `account.self` | accounts.ts / accountAction | `components/AccountSettings.tsx` |
| `mergeSavedPlaces` | `account.self` | operations.ts / operate | `context/SavedPlacesContext.tsx` |
| `moderateContent` | `platform.admin` | moderation.ts / moderateContent | `components/ModerationCenter.tsx` |
| `moderateReview` | `platform.admin` | domain.ts / Store.moderateReview | `views/AdminPanelView.tsx` |
| `notificationStatus` | `platform.admin` | api.ts / outbox aggregate | `components/PropertyOperationsPanel.tsx` |
| `recordExternalBooking` | `hostels.manage` | operations.ts / operate | `components/ReceptionPanel.tsx` |
| `recordFinanceEntry` | `hostels.manage` | operations.ts / operate | `components/FinancePanel.tsx` |
| `recordStayEvent` | `hostels.manage` | operations.ts / operate | `components/BookingWorkflow.tsx` |
| `registerTraveler` | `public` | domain.ts / Store.registerTraveler | `views/AuthModal.tsx` |
| `rejectBookingChange` | `hostels.manage` | operations.ts / operate | `components/BookingWorkflow.tsx` |
| `releaseUnitBlock` | `hostels.manage` | operations.ts / operate | `components/ReceptionPanel.tsx` |
| `renewRecruitmentJob` | `jobs.manage` | recruitment.ts / recruitmentAction | `views/RecruitmentView.tsx` |
| `replySupportThread` | `public` | operations.ts / operate | `components/BookingWorkflow.tsx` |
| `reportEntranceIssue` | `public` | domain.ts / Store.reportEntranceIssue | `views/BookingTrackingView.tsx` |
| `requestBookingChange` | `public` | operations.ts / operate | `components/BookingWorkflow.tsx` |
| `requestEmailVerification` | `account.self` | accounts.ts / accountAction | `components/AccountSettings.tsx` |
| `requestPasswordRecovery` | `public` | accounts.ts / accountAction | `views/AuthModal.tsx` |
| `requestService` | `public` | services.ts / serviceAction | `views/ServiceDetailView.tsx` |
| `resetPassword` | `public` | accounts.ts / accountAction | `components/AccountSettings.tsx` |
| `resolveSupportThread` | `public` | operations.ts / operate | `components/BookingWorkflow.tsx` |
| `reviewApplication` | `jobs.manage` | job-applications.ts / reviewApplication | `components/JobApplications.tsx` |
| `reviewServiceVerification` | `platform.admin` | service-providers.ts / serviceProviderAction | `components/ServiceProvidersAdmin.tsx` |
| `revokeApplicationSharing` | `account.self` | job-seekers.ts / seekerAction | `views/JobSeekerView.tsx` |
| `saveArticle` | `platform.admin` | domain.ts / Store.saveArticle | `components/admin/AdminArticles.tsx` |
| `saveEmployerOrganization` | `jobs.manage` | recruitment.ts / recruitmentAction | `views/RecruitmentView.tsx` |
| `saveHostel` | `platform.admin` | domain.ts / Store.saveHostel | `components/PropertyManagementPanel.tsx`, `components/PropertyOperationsPanel.tsx` |
| `saveJob` | `jobs.manage` | job-postings.ts / saveJob | No direct feature-code reference found; legacy/compatibility candidate |
| `saveOwnerProfile` | `rentals.manage` | rental-owners.ts / rentalOwnerAction | `views/RentalOwnerView.tsx` |
| `saveOwnerRental` | `rentals.manage` | rental-owners.ts / rentalOwnerAction | `components/PropertyManagementPanel.tsx` |
| `saveProvider` | `platform.admin` | provider-accounts.ts / saveProvider | `components/ProviderAccounts.tsx` |
| `saveProviderService` | `services.provide` | service-providers.ts / serviceProviderAction | `components/ServicesAdmin.tsx` |
| `saveRecruitmentJob` | `jobs.manage` | recruitment.ts / recruitmentAction | `views/RecruitmentView.tsx` |
| `saveRecruitmentNote` | `jobs.manage` | recruitment.ts / recruitmentAction | `views/RecruitmentView.tsx` |
| `saveRental` | `platform.admin` | domain.ts / Store.saveRental | `components/PropertyManagementPanel.tsx` |
| `saveRentalOwnerAccount` | `accounts.assign` | rental-owners.ts / rentalOwnerAction | `components/RentalOwnersAdmin.tsx` |
| `saveSeekerJob` | `account.self` | job-seekers.ts / seekerAction | `views/JobSeekerView.tsx` |
| `saveSeekerProfile` | `account.self` | job-seekers.ts / seekerAction | `views/JobSeekerView.tsx` |
| `saveService` | `services.manage` | services.ts / serviceAction | `components/ServicesAdmin.tsx` |
| `saveServiceBusiness` | `services.provide` | service-providers.ts / serviceProviderAction | `views/ServiceProviderView.tsx` |
| `saveServiceCategory` | `services.manage` | services.ts / serviceAction | `components/ServicesAdmin.tsx` |
| `saveServiceProviderAccount` | `accounts.assign` | service-providers.ts / serviceProviderAction | `components/ServiceProvidersAdmin.tsx` |
| `saveTour` | `tours.manage` | tours.ts / saveTour | `views/ToursView.tsx` |
| `scheduleRecruitmentInterview` | `jobs.manage` | recruitment.ts / recruitmentAction | `views/RecruitmentView.tsx` |
| `sendNotifications` | `platform.admin` | notifications.ts / deliverNotifications | `components/PropertyOperationsPanel.tsx` |
| `setAccountAccess` | `accounts.assign` | authorization.ts / setAccountAccess | `components/AccountAccessManager.tsx` |
| `setCapacity` | `hostels.manage` | domain.ts / Store.setCapacity | `components/PropertyOperationsPanel.tsx` |
| `setHostelStatus` | `hostels.manage` | domain.ts / Store.setHostelStatus | No direct feature-code reference found; legacy/compatibility candidate |
| `setOwnerRentalAvailability` | `rentals.manage` | rental-owners.ts / rentalOwnerAction | `views/RentalOwnerView.tsx` |
| `setRentalStatus` | `platform.admin` | domain.ts / Store.setRentalStatus | No direct feature-code reference found; legacy/compatibility candidate |
| `setVerification` | `platform.admin` | domain.ts / Store.setVerification | `components/PropertyOperationsPanel.tsx` |
| `submitReview` | `public` | domain.ts / Store.submitReview | `views/BookingTrackingView.tsx` |
| `toggleAccountSaved` | `account.self` | operations.ts / operate | `context/SavedPlacesContext.tsx` |
| `toggleCoupon` | `platform.admin` | domain.ts / Store.toggleCoupon | `views/AdminPanelView.tsx` |
| `toggleHostelPublished` | `hostels.manage` | domain.ts / Store.toggleHostelPublished | No direct feature-code reference found; legacy/compatibility candidate |
| `toggleManagerActive` | `platform.admin` | domain.ts / Store.toggleManagerActive | `views/AdminPanelView.tsx` |
| `toggleRentalAvailability` | `platform.admin` | domain.ts / Store.toggleRentalAvailability | No direct feature-code reference found; legacy/compatibility candidate |
| `trackApplication` | `public` | job-applications.ts / applicationProgress | `components/ReferenceTracker.tsx` |
| `trackTour` | `public` | tour-bookings.ts / trackTour | `components/ReferenceTracker.tsx` |
| `translateText` | `public` | translator.ts / translateOnServer | `services/translator.ts` |
| `updateArrivalGuide` | `hostels.manage` | domain.ts / Store.updateArrivalGuide | `components/PropertyOperationsPanel.tsx` |
| `updateBookingStatus` | `hostels.manage` | domain.ts / Store.updateBookingStatus | `views/AdminPanelView.tsx`, `views/ManagerPanelView.tsx` |
| `updateHostelLocation` | `hostels.manage` | domain.ts / Store.updateHostelLocation | `components/PropertyOperationsPanel.tsx` |
| `updateOwnerInquiry` | `rentals.manage` | rental-owners.ts / rentalOwnerAction | `views/RentalOwnerView.tsx` |
| `updatePlatformSettings` | `platform.admin` | operations.ts / operate | `components/PlatformSettings.tsx` |
| `updateProfile` | `account.self` | accounts.ts / accountAction | `components/AccountSettings.tsx` |
| `updateProviderServiceRequest` | `services.provide` | service-providers.ts / serviceProviderAction | `views/ServiceProviderView.tsx` |
| `updateRentalInquiryStatus` | `platform.admin` | domain.ts / Store.updateRentalInquiryStatus | `views/AdminPanelView.tsx` |
| `updateServiceRequest` | `services.manage` | services.ts / serviceAction | `components/ServicesAdmin.tsx` |
| `verifyEmail` | `public` | accounts.ts / accountAction | `components/AccountSettings.tsx` |
| `withdrawJobApplication` | `account.self` | job-seekers.ts / seekerAction | `views/JobSeekerView.tsx` |

**Coverage note:** 107/112 actions have a static reference outside the ApiStore wrapper/test files. Five without such reference (`saveJob`, `setHostelStatus`, `setRentalStatus`, `toggleHostelPublished`, `toggleRentalAvailability`) remain schema-exposed, tested compatibility/domain paths in the source; newer recruitment/moderation workflows provide the visible editors. Do not assume these are dead or remove them until client compatibility is reviewed. The separate media/document/demo operations are not counted in the 112.

Runtime evidence: the native suite passed at the audit base; browser gate blocked. This catalog is not an instruction to exercise live endpoints or a substitute for authorization testing.
