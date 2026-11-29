# Database ERD and physical schema catalog — Task 13

## Observed schema

This is the schema of a **fresh disposable local SQLite/libSQL database** initialized with the audited code; not a production or staging dump. The migration CLI and schema check succeeded. SQLite metadata was independently enumerated via `sqlite_master`, `PRAGMA table_info`, `PRAGMA foreign_key_list`, `PRAGMA index_list`, and `PRAGMA index_info`; no customer rows were queried. Results: **81 physical tables, 657 columns, 77 declared FK constraints, 90 explicit indexes, 95 constraint/automatic indexes (185 total)**. `integrity_check=ok`, no FK violations, schemaReady=true. Conditional demo tables are described below and were not counted in this fresh non-demo schema.

Source of truth: `server/relational-schema.ts`, `server/relational-store.ts`, `server/migrations.ts`, `server/relational-migration.ts`, `server/database.ts` and individual module DDL. IDs and scope are retained; properties have composite keys (kind,id), rooms have composite keys (hostel_id,id). SQL tables still contain JSON columns for structured fields; relational migration does not mean every nested domain value is normalized.

## Relationship diagrams

The following diagrams show the main domain relationships as readable slices. Solid relationships denote the principal declared FKs; full FK groups and deletion rules are in the physical catalog. Some schema FKs are composite even when a diagram label is short. Dashed conceptual owner/receipt links are described in text rather than misrepresented as enforced FKs.

### Accounts, properties, and bookings

```mermaid
erDiagram
    USERS ||--o| USER_CREDENTIALS : has
    USERS ||--o{ MANAGER_PROPERTIES : assigned
    PROPERTIES ||--o{ MANAGER_PROPERTIES : assigned
    PROPERTIES ||--o{ ROOM_TYPES : contains
    ROOM_TYPES ||--o{ PHYSICAL_UNITS : contains
    ROOM_TYPES ||--o{ BOOKINGS : reserved
    USERS o|--o{ BOOKINGS : traveler
    PROPERTIES ||--o{ PROPERTY_IMAGES : owns
    PROPERTIES ||--o{ PROPERTY_TRANSLATIONS : localized
    BOOKINGS ||--o{ BOOKING_EVENTS : records
    BOOKINGS ||--o{ BOOKING_UNITS : allocates
    PHYSICAL_UNITS ||--o{ BOOKING_UNITS : assigned
    BOOKINGS ||--o{ BOOKING_CHANGES : requests
    BOOKINGS ||--o{ FINANCE_ENTRIES : records
    BOOKINGS ||--o{ SUPPORT_THREADS : concerns
    SUPPORT_THREADS ||--o{ SUPPORT_MESSAGES : contains
    PROPERTIES ||--o{ RENTAL_INQUIRIES : receives
    PROPERTIES ||--o{ REVIEWS : rated
```

### Recruitment and ownership

```mermaid
erDiagram
    USERS ||--o| JOB_SEEKER_PROFILES : owns
    JOB_SEEKER_PROFILES ||--o{ JOB_SEEKER_EXPERIENCE : includes
    JOB_SEEKER_PROFILES ||--o{ JOB_SEEKER_EDUCATION : includes
    JOB_SEEKER_PROFILES ||--o{ JOB_SEEKER_SKILLS : includes
    JOB_SEEKER_PROFILES ||--o{ JOB_SEEKER_LANGUAGES : includes
    USERS ||--o{ JOB_SEEKER_DOCUMENTS : owns
    USERS ||--o| EMPLOYER_ORGANIZATIONS : owns
    JOB_POSTINGS ||--o{ JOB_APPLICATIONS : receives
    JOB_POSTINGS ||--o| RECRUITMENT_JOBS : extends
    JOB_APPLICATIONS ||--o| ACCOUNT_JOB_APPLICATIONS : linked
    JOB_APPLICATIONS ||--o| RECRUITMENT_APPLICATIONS : pipeline
    JOB_APPLICATIONS ||--o{ RECRUITMENT_INTERVIEWS : schedules
    JOB_SEEKER_DOCUMENTS o|--o{ ACCOUNT_JOB_APPLICATIONS : consented_document
    USERS ||--o| RENTAL_OWNER_ACCOUNTS : capability
    RENTAL_OWNER_ACCOUNTS o|--o{ RENTAL_OWNER_PROPERTIES : assignment
    PROPERTIES ||--o| RENTAL_OWNER_PROPERTIES : ownership
    RENTAL_INQUIRIES ||--o| RENTAL_OWNER_INQUIRY_ACCESS : consent
    RENTAL_OWNER_ACCOUNTS ||--o{ RENTAL_OWNER_INQUIRY_ACCESS : receives
```

### Services and central content

```mermaid
erDiagram
    USERS ||--o| SERVICE_PROVIDER_ACCOUNTS : capability
    SERVICE_CATEGORIES ||--o{ SERVICE_LISTINGS : groups
    SERVICE_LISTINGS ||--o{ SERVICE_REQUESTS : receives
    SERVICE_LISTINGS ||--o| SERVICE_PROVIDER_LISTINGS : assignment
    SERVICE_PROVIDER_ACCOUNTS o|--o{ SERVICE_PROVIDER_LISTINGS : owns
    SERVICE_REQUESTS ||--o| SERVICE_PROVIDER_REQUEST_ACCESS : consent
    SERVICE_PROVIDER_ACCOUNTS ||--o{ SERVICE_PROVIDER_REQUEST_ACCESS : receives
    SERVICE_LISTINGS ||--o{ SERVICE_VERIFICATION_REVIEWS : reviewed
    ARTICLES ||--o{ ARTICLE_TRANSLATIONS : localized
    USERS ||--o{ ADMIN_CASES : creates
    USERS ||--o{ ADMIN_ACTIVITY : records
```

Tours retain their separate listing/booking tables; the listing identity/ownership and booking snapshot are associated in the domain handlers rather than a declared FK between these two tables on the observed schema. Moderation (`module,content_id`), sessions, auth tokens, outbox, legacy provider listings and various audit records similarly contain logical references or historical snapshots; not every logical reference is a declared FK. Treat that as an explicit audit boundary: verify retention and deletion semantics before proposing a constraint migration. No destructive test or migration was performed on deployment data.

### Conditional synthetic data provenance

```mermaid
erDiagram
    USERS ||--o{ DEMO_BATCHES : created_by
    DEMO_BATCHES ||--o{ DEMO_RECORDS : contains
```

`demo_batches` (PK id; unique recipe_hash; creator FK, status, plan and manifest metadata), `demo_records` (PK batch_id/table_name/pk_json; unique table_name/pk_json; row_hash) are created only by the guarded demo manager, identified by `demo-v1`. The baseline fresh non-demo initialization did not create them; their schema is source-inspected in `server/demo/manager.ts`, not counted in observed physical metadata.

## Migration inventory

| Step | Implementation | Purpose |
| --- | --- | --- |
| 1 | migrations.ts | Shared typed property records and media assets, legacy state preserved |
| 2 | migrations.ts | Operational records and auth token persistence |
| 3 | relational-migration.ts / relational-schema.ts | Normalized domain tables, key/index relationships, legacy archived state |
| Provider tables | job-postings.ts, job-applications.ts, tours.ts, tour-bookings.ts, provider-accounts.ts | Additive provider accounts/listings/bookings |
| Services | services.ts | Service categories, listings and requests |
| media-cleanup-v1 | media-cleanup.ts | Durable deletion queue |
| authorization-v1 | authorization.ts | Legacy capability compatibility and access events |
| job-seekers-v1 | job-seekers.ts | Profiles, documents, linked applications, saved jobs |
| employer-recruitment-v1 | recruitment-storage.ts | Organization, job lifecycle, application stages/interviews/events |
| content-moderation-v1 | moderation-storage.ts | Moderation state and history |
| rental-owner-v1 | rental-owner-storage.ts | Owner capability, assignment, media, inquiry consent, events |
| service-provider-v1 | service-provider-storage.ts | Provider capability, listing assignment, media, request consent, verification, events |
| central-admin-v1 | central-admin-storage.ts | Cases and activity |
| release-readiness-v1 | release-storage.ts | Recent-account index |
| demo-v1 (conditional) | demo/manager.ts | Isolated synthetic batch/provenance tables |

Environment marker must match runtime; production/testing require an explicit target, staging has additional path/storage guards. Managed persistence adds migration recovery-point requirements. Legacy `legacy_*_v2` tables are retained recovery artifacts, not proof of duplicate active domain modules.

## Complete table / foreign key inventory

FK notation: column group → referenced table(columns); ON DELETE rule. The two index counts are explicit / constraint-created. SQLite integer primary keys may not create a separate index.

| Physical table | PK columns | Columns | Declared foreign keys | Index counts |
| --- | --- | ---: | --- | ---: |
| `account_job_applications` | `reference` | 9 | document_id, user_id → job_seeker_documents(id, user_id); NO ACTION<br>reference, job_id → job_applications(reference, job_id); CASCADE<br>user_id → users(id); CASCADE | 2 / 1 |
| `admin_activity` | `id` | 7 | actor_id → users(id); SET NULL | 1 / 1 |
| `admin_activity_reads` | `user_id` | 2 | user_id → users(id); CASCADE | 0 / 1 |
| `admin_cases` | `id` | 10 | created_by → users(id); SET NULL | 2 / 1 |
| `app_settings` | `key` | 4 | — | 1 / 1 |
| `article_translations` | `article_id`, `language` | 7 | article_id → articles(id); CASCADE | 1 / 1 |
| `articles` | `id` | 18 | — | 4 / 1 |
| `audit_logs` | `id` | 11 | — | 2 / 1 |
| `auth_tokens` | `token_hash` | 5 | — | 2 / 1 |
| `authorization_events` | `id` | 7 | — | 1 / 1 |
| `booking_changes` | `id` | 18 | booking_id → bookings(id); CASCADE | 2 / 1 |
| `booking_events` | `booking_id`, `id` | 9 | booking_id → bookings(id); CASCADE | 1 / 1 |
| `booking_units` | `booking_id`, `unit_id` | 6 | hostel_id, room_id, unit_id → physical_units(hostel_id, room_id, id); RESTRICT<br>booking_id, hostel_id, room_id → bookings(id, hostel_id, room_type_id); CASCADE | 1 / 1 |
| `bookings` | `id` | 58 | traveler_user_id → users(id); SET NULL<br>hostel_id, room_type_id → room_types(hostel_id, id); RESTRICT<br>property_kind, hostel_id → properties(kind, id); RESTRICT | 7 / 6 |
| `capacity_overrides` | `hostel_id`, `room_type_id`, `date` | 6 | hostel_id, room_type_id → room_types(hostel_id, id); CASCADE | 1 / 1 |
| `content_moderation` | `module`, `content_id` | 5 | — | 1 / 1 |
| `coupons` | `code` | 11 | — | 1 / 1 |
| `employer_organizations` | `user_id` | 8 | user_id → users(id); NO ACTION | 0 / 1 |
| `finance_entries` | `id` | 11 | booking_id, hostel_id → bookings(id, hostel_id); RESTRICT | 2 / 2 |
| `job_applications` | `reference` | 9 | job_id → job_postings(id); NO ACTION | 2 / 2 |
| `job_postings` | `id` | 14 | — | 0 / 1 |
| `job_seeker_documents` | `id` | 7 | user_id → users(id); CASCADE | 0 / 3 |
| `job_seeker_education` | `user_id`, `id` | 3 | user_id → job_seeker_profiles(user_id); CASCADE | 0 / 1 |
| `job_seeker_experience` | `user_id`, `id` | 3 | user_id → job_seeker_profiles(user_id); CASCADE | 0 / 1 |
| `job_seeker_languages` | `user_id`, `code` | 3 | user_id → job_seeker_profiles(user_id); CASCADE | 0 / 1 |
| `job_seeker_profiles` | `user_id` | 4 | user_id → users(id); CASCADE | 0 / 1 |
| `job_seeker_skills` | `user_id`, `skill` | 2 | user_id → job_seeker_profiles(user_id); CASCADE | 0 / 1 |
| `legacy_app_state_v2` | `id` | 2 | — | 0 / 0 |
| `legacy_operational_records_v2` | `kind`, `id` | 3 | — | 0 / 1 |
| `legacy_properties_v2` | `kind`, `id` | 3 | — | 0 / 1 |
| `legacy_provider_access` | `user_id`, `provider_role` | 2 | user_id → users(id); CASCADE | 0 / 1 |
| `manager_properties` | `user_id`, `hostel_id` | 5 | property_kind, hostel_id → properties(kind, id); RESTRICT<br>user_id → users(id); CASCADE | 2 / 1 |
| `media_assets` | `id` | 7 | — | 1 / 1 |
| `media_deletions` | `id` | 4 | — | 0 / 1 |
| `migration_backups` | `version` | 3 | — | 0 / 0 |
| `moderation_events` | `id` | 8 | actor_id → users(id); SET NULL | 1 / 1 |
| `module_migrations` | `name` | 2 | — | 0 / 1 |
| `outbox` | `id` | 10 | — | 1 / 1 |
| `phrases` | `id` | 11 | — | 1 / 1 |
| `physical_units` | `hostel_id`, `room_id`, `id` | 6 | hostel_id, room_id → room_types(hostel_id, id); CASCADE | 1 / 2 |
| `properties` | `kind`, `id` | 26 | — | 6 / 1 |
| `property_images` | `kind`, `property_id`, `id` | 8 | kind, property_id → properties(kind, id); CASCADE | 2 / 1 |
| `property_photos` | `kind`, `property_id`, `position` | 6 | kind, property_id → properties(kind, id); CASCADE | 2 / 1 |
| `property_translations` | `kind`, `property_id`, `language`, `field` | 7 | kind, property_id → properties(kind, id); CASCADE | 1 / 1 |
| `provider_accounts` | `user_id` | 3 | user_id → users(id); CASCADE | 0 / 1 |
| `rate_limits` | `key` | 3 | — | 1 / 1 |
| `recruitment_applications` | `reference` | 4 | reference → job_applications(reference); CASCADE | 0 / 1 |
| `recruitment_events` | `id` | 8 | job_id → job_postings(id); SET NULL<br>actor_id → users(id); SET NULL<br>owner_id → users(id); NO ACTION | 2 / 1 |
| `recruitment_interviews` | `id` | 8 | reference → job_applications(reference); CASCADE | 1 / 1 |
| `recruitment_jobs` | `job_id` | 5 | job_id → job_postings(id); CASCADE | 0 / 1 |
| `rental_inquiries` | `id` | 20 | property_kind, property_id → properties(kind, id); RESTRICT | 2 / 3 |
| `rental_owner_accounts` | `user_id` | 8 | user_id → users(id); RESTRICT | 0 / 1 |
| `rental_owner_events` | `id` | 7 | actor_id → users(id); SET NULL<br>owner_id → users(id); SET NULL | 1 / 1 |
| `rental_owner_inquiry_access` | `inquiry_id` | 3 | owner_id → rental_owner_accounts(user_id); RESTRICT<br>inquiry_id → rental_inquiries(id); CASCADE | 1 / 1 |
| `rental_owner_media` | `asset_id` | 4 | property_kind, property_id → properties(kind, id); RESTRICT<br>owner_id → rental_owner_accounts(user_id); RESTRICT<br>asset_id → media_assets(id); CASCADE | 1 / 1 |
| `rental_owner_properties` | `property_id` | 6 | property_kind, property_id → properties(kind, id); RESTRICT<br>owner_id → rental_owner_accounts(user_id); RESTRICT | 1 / 1 |
| `reviews` | `id` | 15 | booking_id, hostel_id → bookings(id, hostel_id); RESTRICT<br>property_kind, hostel_id → properties(kind, id); RESTRICT | 3 / 1 |
| `room_translations` | `hostel_id`, `room_id`, `language`, `field` | 7 | hostel_id, room_id → room_types(hostel_id, id); CASCADE | 1 / 1 |
| `room_types` | `hostel_id`, `id` | 11 | property_kind, hostel_id → properties(kind, id); CASCADE | 2 / 1 |
| `runtime_environment` | `id` | 2 | — | 0 / 0 |
| `saved_jobs` | `user_id`, `job_id` | 6 | job_id → job_postings(id); CASCADE<br>user_id → users(id); CASCADE | 0 / 1 |
| `saved_places` | `user_id`, `place` | 4 | user_id → users(id); CASCADE | 1 / 1 |
| `schema_migrations` | `version` | 2 | — | 0 / 0 |
| `service_categories` | `id` | 7 | — | 0 / 2 |
| `service_listings` | `id` | 31 | category_id → service_categories(id); RESTRICT | 3 / 2 |
| `service_provider_accounts` | `user_id` | 8 | user_id → users(id); RESTRICT | 0 / 1 |
| `service_provider_events` | `id` | 6 | actor_id → users(id); SET NULL<br>owner_id → users(id); SET NULL | 1 / 1 |
| `service_provider_listings` | `service_id` | 3 | owner_id → service_provider_accounts(user_id); RESTRICT<br>service_id → service_listings(id); RESTRICT | 1 / 1 |
| `service_provider_media` | `asset_id` | 3 | owner_id → service_provider_accounts(user_id); RESTRICT<br>service_id → service_listings(id); RESTRICT<br>asset_id → media_assets(id); CASCADE | 1 / 1 |
| `service_provider_request_access` | `reference` | 2 | owner_id → service_provider_accounts(user_id); RESTRICT<br>reference → service_requests(reference); CASCADE | 1 / 1 |
| `service_requests` | `reference` | 11 | service_id → service_listings(id); RESTRICT | 1 / 2 |
| `service_verification_reviews` | `id` | 6 | reviewer_id → users(id); RESTRICT<br>service_id → service_listings(id); RESTRICT | 1 / 1 |
| `sessions` | `token_hash` | 3 | — | 2 / 1 |
| `support_messages` | `thread_id`, `id` | 8 | thread_id → support_threads(id); CASCADE | 1 / 1 |
| `support_threads` | `id` | 8 | booking_id → bookings(id); CASCADE | 2 / 1 |
| `tour_bookings` | `reference` | 14 | — | 1 / 2 |
| `tour_listings` | `id` | 17 | — | 0 / 1 |
| `unit_block_units` | `block_id`, `unit_id` | 6 | hostel_id, room_id, unit_id → physical_units(hostel_id, room_id, id); RESTRICT<br>block_id, hostel_id, room_id → unit_blocks(id, hostel_id, room_type_id); CASCADE | 1 / 1 |
| `unit_blocks` | `id` | 10 | hostel_id, room_type_id → room_types(hostel_id, id); RESTRICT | 2 / 2 |
| `user_credentials` | `user_id` | 5 | user_id → users(id); CASCADE | 1 / 1 |
| `users` | `id` | 13 | — | 2 / 2 |

## Complete column and index catalog

All 81 observed tables below. PK suffix is SQLite PK ordinal; NOT NULL is the declared pragma flag (implicit PK nullability differs by SQLite table design). Index columns reflect `index_info`; sort direction, collation, expression and partial-index predicates require consulting the source DDL. No data or secret values are included.

### `account_job_applications`

`reference` TEXT PK1, `job_id` TEXT NOT NULL, `user_id` TEXT NOT NULL, `document_id` TEXT, `profile_snapshot_json` TEXT, `consent_at` TEXT NOT NULL, `withdrawn_at` TEXT, `job_title` TEXT NOT NULL, `company` TEXT NOT NULL.

Indexes: `account_job_applications_document` (document_id, user_id); `account_job_applications_current` (user_id, job_id) UNIQUE PARTIAL; `sqlite_autoindex_account_job_applications_1` (reference) UNIQUE [constraint].

### `admin_activity`

`id` TEXT PK1, `actor_id` TEXT, `kind` TEXT NOT NULL, `module` TEXT NOT NULL, `target_id` TEXT NOT NULL, `reason` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `admin_activity_time` (created_at, id); `sqlite_autoindex_admin_activity_1` (id) UNIQUE [constraint].

### `admin_activity_reads`

`user_id` TEXT PK1, `through_at` TEXT NOT NULL.

Indexes: `sqlite_autoindex_admin_activity_reads_1` (user_id) UNIQUE [constraint].

### `admin_cases`

`id` TEXT PK1, `module` TEXT NOT NULL, `target_id` TEXT NOT NULL, `kind` TEXT NOT NULL, `body` TEXT NOT NULL, `status` TEXT NOT NULL, `version` INTEGER NOT NULL, `created_by` TEXT, `created_at` TEXT NOT NULL, `updated_at` TEXT NOT NULL.

Indexes: `admin_cases_status` (status, kind, updated_at, id); `admin_cases_target` (module, target_id, updated_at, id); `sqlite_autoindex_admin_cases_1` (id) UNIQUE [constraint].

### `app_settings`

`key` TEXT PK1 NOT NULL, `value` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `app_settings_sort` (sort_order); `sqlite_autoindex_app_settings_1` (key) UNIQUE [constraint].

### `article_translations`

`article_id` TEXT PK1 NOT NULL, `language` TEXT PK2 NOT NULL, `title` TEXT, `summary` TEXT, `content` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `article_translations_sort` (sort_order); `sqlite_autoindex_article_translations_1` (article_id, language) UNIQUE [constraint].

### `articles`

`id` TEXT PK1 NOT NULL, `slug` TEXT NOT NULL, `title` TEXT NOT NULL, `summary` TEXT NOT NULL, `category` TEXT, `featured_image` TEXT, `content` TEXT NOT NULL, `author` TEXT, `language` TEXT NOT NULL, `status` TEXT NOT NULL, `last_verified_date` TEXT, `created_at` TEXT NOT NULL, `updated_at` TEXT NOT NULL, `is_sample_draft` INTEGER, `tags` TEXT, `sources` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `articles_image` (featured_image); `articles_slug` (slug) UNIQUE PARTIAL; `articles_public` (status, language, created_at); `articles_sort` (sort_order); `sqlite_autoindex_articles_1` (id) UNIQUE [constraint].

### `audit_logs`

`id` TEXT PK1 NOT NULL, `timestamp` TEXT, `actor_id` TEXT, `actor_name` TEXT, `actor_role` TEXT, `action` TEXT, `target_type` TEXT, `target_id` TEXT, `details` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `audit_logs_recent` (timestamp); `audit_logs_sort` (sort_order); `sqlite_autoindex_audit_logs_1` (id) UNIQUE [constraint].

### `auth_tokens`

`token_hash` TEXT PK1, `user_id` TEXT NOT NULL, `purpose` TEXT NOT NULL, `expires_at` INTEGER NOT NULL, `used_at` INTEGER.

Indexes: `auth_tokens_expiry` (expires_at); `auth_tokens_user` (user_id, purpose); `sqlite_autoindex_auth_tokens_1` (token_hash) UNIQUE [constraint].

### `authorization_events`

`id` TEXT PK1, `actor_id` TEXT NOT NULL, `target_id` TEXT NOT NULL, `before_json` TEXT NOT NULL, `after_json` TEXT NOT NULL, `reason` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `authorization_events_target` (target_id, created_at); `sqlite_autoindex_authorization_events_1` (id) UNIQUE [constraint].

### `booking_changes`

`id` TEXT PK1 NOT NULL, `booking_id` TEXT NOT NULL, `check_in` TEXT, `check_out` TEXT, `booking_version` TEXT, `property_version` TEXT, `reason` TEXT, `requested_by` TEXT, `created_at` TEXT, `guest_accepted_at` TEXT, `status` TEXT, `guests_count` INTEGER, `quantity` INTEGER, `amount_amd` INTEGER, `difference_amd` INTEGER, `pricing` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `booking_changes_booking` (booking_id, status); `booking_changes_sort` (sort_order); `sqlite_autoindex_booking_changes_1` (id) UNIQUE [constraint].

### `booking_events`

`booking_id` TEXT PK1 NOT NULL, `id` TEXT PK2 NOT NULL, `at` TEXT, `actor_id` TEXT, `action` TEXT, `reason` TEXT, `amount_amd` INTEGER, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `booking_events_sort` (sort_order); `sqlite_autoindex_booking_events_1` (booking_id, id) UNIQUE [constraint].

### `booking_units`

`booking_id` TEXT PK1 NOT NULL, `hostel_id` TEXT NOT NULL, `room_id` TEXT NOT NULL, `unit_id` TEXT PK2 NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `booking_units_sort` (sort_order); `sqlite_autoindex_booking_units_1` (booking_id, unit_id) UNIQUE [constraint].

### `bookings`

`id` TEXT PK1 NOT NULL, `property_kind` TEXT NOT NULL, `hostel_id` TEXT NOT NULL, `room_type_id` TEXT NOT NULL, `tracking_code` TEXT NOT NULL, `private_token` TEXT NOT NULL, `idempotency_key` TEXT, `traveler_user_id` TEXT, `hostel_name` TEXT, `room_type_name` TEXT, `guest_name` TEXT NOT NULL, `contact_type` TEXT NOT NULL, `guest_contact` TEXT NOT NULL, `check_in` TEXT NOT NULL, `check_out` TEXT NOT NULL, `estimated_arrival_time` TEXT, `special_requests` TEXT, `coupon_code` TEXT, `rejection_reason` TEXT, `cancellation_reason` TEXT, `confirmed_at` TEXT, `created_at` TEXT NOT NULL, `updated_at` TEXT NOT NULL, `expires_at` TEXT NOT NULL, `language` TEXT, `request_fingerprint` TEXT, `source` TEXT, `actual_arrival_date` TEXT, `arrival_mode` TEXT, `checked_in_at` TEXT, `checked_out_at` TEXT, `reminder_at` TEXT, `escalated_at` TEXT, `version_token` TEXT, `entrance_issue_note` TEXT, `review_id` TEXT, `nights` INTEGER NOT NULL, `guests_count` INTEGER NOT NULL, `quantity` INTEGER NOT NULL, `early_check_in_fee_amd` INTEGER, `late_check_in_fee_amd` INTEGER, `extra_services_fee_amd` INTEGER, `base_amount_amd` INTEGER NOT NULL, `discount_percent` INTEGER NOT NULL, `discount_amount_amd` INTEGER NOT NULL, `final_amount_amd` INTEGER NOT NULL, `cancellation_charge_amd` INTEGER, `status` TEXT NOT NULL, `is_lower_bunk_requested` INTEGER, `is_immediate_arrival` INTEGER, `is_overnight_arrival` INTEGER, `entrance_issue_reported` INTEGER, `agreement` TEXT, `search_context` TEXT, `selected_service_ids` TEXT, `commission_rule` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `bookings_checked_in` (hostel_id) PARTIAL; `bookings_hostel_active` (hostel_id, status, check_out); `bookings_hostel_status` (hostel_id, status, created_at); `bookings_due` (status, expires_at); `bookings_traveler` (traveler_user_id, created_at); `bookings_inventory` (hostel_id, room_type_id, status, check_out, check_in); `bookings_sort` (sort_order); `sqlite_autoindex_bookings_6` (id, hostel_id, room_type_id) UNIQUE [constraint]; `sqlite_autoindex_bookings_5` (id, hostel_id) UNIQUE [constraint]; `sqlite_autoindex_bookings_4` (id) UNIQUE [constraint]; `sqlite_autoindex_bookings_3` (idempotency_key) UNIQUE [constraint]; `sqlite_autoindex_bookings_2` (private_token) UNIQUE [constraint]; `sqlite_autoindex_bookings_1` (tracking_code) UNIQUE [constraint].

### `capacity_overrides`

`hostel_id` TEXT PK1 NOT NULL, `room_type_id` TEXT PK2 NOT NULL, `date` TEXT PK3 NOT NULL, `capacity` INTEGER NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `capacity_overrides_sort` (sort_order); `sqlite_autoindex_capacity_overrides_1` (hostel_id, room_type_id, date) UNIQUE [constraint].

### `content_moderation`

`module` TEXT PK1 NOT NULL, `content_id` TEXT PK2 NOT NULL, `status` TEXT NOT NULL, `version` INTEGER NOT NULL, `updated_at` TEXT NOT NULL.

Indexes: `content_moderation_queue` (status, module, updated_at); `sqlite_autoindex_content_moderation_1` (module, content_id) UNIQUE [constraint].

### `coupons`

`code` TEXT PK1 NOT NULL, `percent` INTEGER NOT NULL, `min_amount_amd` INTEGER NOT NULL, `max_uses` INTEGER NOT NULL, `used_count` INTEGER NOT NULL, `active` INTEGER NOT NULL, `starts_at` TEXT NOT NULL, `expires_at` TEXT NOT NULL, `description` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `coupons_sort` (sort_order); `sqlite_autoindex_coupons_1` (code) UNIQUE [constraint].

### `employer_organizations`

`user_id` TEXT PK1 NOT NULL, `version` INTEGER NOT NULL, `name` TEXT NOT NULL, `description` TEXT NOT NULL, `website` TEXT NOT NULL, `phone` TEXT NOT NULL, `city` TEXT NOT NULL, `updated_at` TEXT NOT NULL.

Indexes: `sqlite_autoindex_employer_organizations_1` (user_id) UNIQUE [constraint].

### `finance_entries`

`id` TEXT PK1 NOT NULL, `booking_id` TEXT NOT NULL, `hostel_id` TEXT NOT NULL, `kind` TEXT NOT NULL, `reason` TEXT, `actor_id` TEXT, `created_at` TEXT NOT NULL, `request_id` TEXT NOT NULL, `amount_amd` INTEGER NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `finance_entries_hostel` (hostel_id, created_at); `finance_entries_sort` (sort_order); `sqlite_autoindex_finance_entries_2` (booking_id, request_id) UNIQUE [constraint]; `sqlite_autoindex_finance_entries_1` (id) UNIQUE [constraint].

### `job_applications`

`reference` TEXT PK1, `job_id` TEXT NOT NULL, `request_id` TEXT NOT NULL, `fingerprint` TEXT NOT NULL, `name` TEXT NOT NULL, `contact` TEXT NOT NULL, `message` TEXT NOT NULL, `submitted_at` TEXT NOT NULL, `status` TEXT NOT NULL.

Indexes: `job_applications_job_submitted` (job_id, submitted_at, reference); `job_applications_reference_job` (reference, job_id) UNIQUE; `sqlite_autoindex_job_applications_2` (request_id) UNIQUE [constraint]; `sqlite_autoindex_job_applications_1` (reference) UNIQUE [constraint].

### `job_postings`

`id` TEXT PK1, `owner_id` TEXT NOT NULL, `title` TEXT NOT NULL, `company` TEXT NOT NULL, `location` TEXT NOT NULL, `schedule` TEXT NOT NULL, `description` TEXT NOT NULL, `contact` TEXT NOT NULL, `salary` INTEGER, `period` TEXT NOT NULL, `status` TEXT NOT NULL, `version` INTEGER NOT NULL, `created_at` TEXT NOT NULL, `approved` INTEGER NOT NULL.

Indexes: `sqlite_autoindex_job_postings_1` (id) UNIQUE [constraint].

### `job_seeker_documents`

`id` TEXT PK1, `user_id` TEXT NOT NULL, `name` TEXT NOT NULL, `content` BLOB NOT NULL, `sha256` TEXT NOT NULL, `byte_size` INTEGER NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `sqlite_autoindex_job_seeker_documents_3` (user_id, sha256) UNIQUE [constraint]; `sqlite_autoindex_job_seeker_documents_2` (id, user_id) UNIQUE [constraint]; `sqlite_autoindex_job_seeker_documents_1` (id) UNIQUE [constraint].

### `job_seeker_education`

`id` TEXT PK2 NOT NULL, `user_id` TEXT PK1 NOT NULL, `data_json` TEXT NOT NULL.

Indexes: `sqlite_autoindex_job_seeker_education_1` (user_id, id) UNIQUE [constraint].

### `job_seeker_experience`

`id` TEXT PK2 NOT NULL, `user_id` TEXT PK1 NOT NULL, `data_json` TEXT NOT NULL.

Indexes: `sqlite_autoindex_job_seeker_experience_1` (user_id, id) UNIQUE [constraint].

### `job_seeker_languages`

`user_id` TEXT PK1 NOT NULL, `code` TEXT PK2 NOT NULL, `proficiency` TEXT NOT NULL.

Indexes: `sqlite_autoindex_job_seeker_languages_1` (user_id, code) UNIQUE [constraint].

### `job_seeker_profiles`

`user_id` TEXT PK1, `version` INTEGER NOT NULL, `profile_json` TEXT NOT NULL, `updated_at` TEXT NOT NULL.

Indexes: `sqlite_autoindex_job_seeker_profiles_1` (user_id) UNIQUE [constraint].

### `job_seeker_skills`

`user_id` TEXT PK1 NOT NULL, `skill` TEXT PK2 NOT NULL.

Indexes: `sqlite_autoindex_job_seeker_skills_1` (user_id, skill) UNIQUE [constraint].

### `legacy_app_state_v2`

`id` INTEGER PK1, `data` TEXT NOT NULL.

Indexes: none.

### `legacy_operational_records_v2`

`kind` TEXT PK1 NOT NULL, `id` TEXT PK2 NOT NULL, `data` TEXT NOT NULL.

Indexes: `sqlite_autoindex_legacy_operational_records_v2_1` (kind, id) UNIQUE [constraint].

### `legacy_properties_v2`

`id` TEXT PK2 NOT NULL, `kind` TEXT PK1 NOT NULL, `data` TEXT NOT NULL.

Indexes: `sqlite_autoindex_legacy_properties_v2_1` (kind, id) UNIQUE [constraint].

### `legacy_provider_access`

`user_id` TEXT PK1 NOT NULL, `provider_role` TEXT PK2 NOT NULL.

Indexes: `sqlite_autoindex_legacy_provider_access_1` (user_id, provider_role) UNIQUE [constraint].

### `manager_properties`

`user_id` TEXT PK1 NOT NULL, `hostel_id` TEXT PK2 NOT NULL, `property_kind` TEXT NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `manager_properties_hostel` (hostel_id, user_id); `manager_properties_sort` (sort_order); `sqlite_autoindex_manager_properties_1` (user_id, hostel_id) UNIQUE [constraint].

### `media_assets`

`id` TEXT PK1, `url` TEXT NOT NULL, `storage_key` TEXT NOT NULL, `backend` TEXT NOT NULL, `bytes` INTEGER NOT NULL, `created_by` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `media_assets_created` (created_at); `sqlite_autoindex_media_assets_1` (id) UNIQUE [constraint].

### `media_deletions`

`id` TEXT PK1, `scope` TEXT NOT NULL, `asset_json` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `sqlite_autoindex_media_deletions_1` (id) UNIQUE [constraint].

### `migration_backups`

`version` INTEGER PK1, `data` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: none.

### `moderation_events`

`id` TEXT PK1, `module` TEXT NOT NULL, `content_id` TEXT NOT NULL, `from_status` TEXT NOT NULL, `to_status` TEXT NOT NULL, `note` TEXT NOT NULL, `actor_id` TEXT, `created_at` TEXT NOT NULL.

Indexes: `moderation_events_content` (module, content_id, created_at, id); `sqlite_autoindex_moderation_events_1` (id) UNIQUE [constraint].

### `module_migrations`

`name` TEXT PK1, `applied_at` TEXT NOT NULL.

Indexes: `sqlite_autoindex_module_migrations_1` (name) UNIQUE [constraint].

### `outbox`

`id` TEXT PK1, `channel` TEXT NOT NULL, `recipient` TEXT NOT NULL, `subject` TEXT NOT NULL, `text` TEXT NOT NULL, `status` TEXT NOT NULL, `attempts` INTEGER NOT NULL, `next_attempt` INTEGER NOT NULL, `created_at` INTEGER NOT NULL, `last_error` TEXT.

Indexes: `outbox_dispatch` (status, next_attempt, created_at); `sqlite_autoindex_outbox_1` (id) UNIQUE [constraint].

### `phrases`

`id` TEXT PK1 NOT NULL, `category` TEXT, `category_label_fa` TEXT, `fa` TEXT, `en` TEXT, `ru` TEXT, `hy` TEXT, `phonetic_hy` TEXT, `note` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `phrases_sort` (sort_order); `sqlite_autoindex_phrases_1` (id) UNIQUE [constraint].

### `physical_units`

`hostel_id` TEXT PK1 NOT NULL, `room_id` TEXT PK2 NOT NULL, `id` TEXT PK3 NOT NULL, `label` TEXT NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `physical_units_sort` (sort_order); `sqlite_autoindex_physical_units_2` (hostel_id, id) UNIQUE [constraint]; `sqlite_autoindex_physical_units_1` (hostel_id, room_id, id) UNIQUE [constraint].

### `properties`

`kind` TEXT PK1 NOT NULL, `id` TEXT PK2 NOT NULL, `slug` TEXT NOT NULL, `city` TEXT NOT NULL, `district` TEXT, `phone` TEXT, `email` TEXT, `neighborhood` TEXT, `property_type` TEXT, `rental_type` TEXT, `min_price_per_night_amd` INTEGER, `price_per_night_amd` INTEGER, `price_per_month_amd` INTEGER, `area_sqm` INTEGER, `near_metro` INTEGER, `monthly_stay_available` INTEGER, `reception24h` INTEGER, `listing_status` TEXT, `is_published` INTEGER, `public_preview` INTEGER, `sample_content` INTEGER, `facts_confirmed` INTEGER, `created_at` TEXT NOT NULL, `updated_at` TEXT NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `properties_entrance_image` ((expression)); `properties_rental_price` (kind, listing_status, price_per_month_amd); `properties_hostel_price` (kind, is_published, min_price_per_night_amd); `properties_public` (kind, is_published, listing_status, city); `properties_slug` (kind, slug) UNIQUE PARTIAL; `properties_sort` (sort_order); `sqlite_autoindex_properties_1` (kind, id) UNIQUE [constraint].

### `property_images`

`kind` TEXT PK1 NOT NULL, `property_id` TEXT PK2 NOT NULL, `id` TEXT PK3 NOT NULL, `url` TEXT NOT NULL, `alt` TEXT, `room_type_id` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `property_images_url` (url); `property_images_sort` (sort_order); `sqlite_autoindex_property_images_1` (kind, property_id, id) UNIQUE [constraint].

### `property_photos`

`kind` TEXT PK1 NOT NULL, `property_id` TEXT PK2 NOT NULL, `position` INTEGER PK3 NOT NULL, `url` TEXT NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `property_photos_url` (url); `property_photos_sort` (sort_order); `sqlite_autoindex_property_photos_1` (kind, property_id, position) UNIQUE [constraint].

### `property_translations`

`kind` TEXT PK1 NOT NULL, `property_id` TEXT PK2 NOT NULL, `language` TEXT PK3 NOT NULL, `field` TEXT PK4 NOT NULL, `value` TEXT NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `property_translations_sort` (sort_order); `sqlite_autoindex_property_translations_1` (kind, property_id, language, field) UNIQUE [constraint].

### `provider_accounts`

`user_id` TEXT PK1, `provider_role` TEXT NOT NULL, `organization` TEXT NOT NULL.

Indexes: `sqlite_autoindex_provider_accounts_1` (user_id) UNIQUE [constraint].

### `rate_limits`

`key` TEXT PK1, `count` INTEGER NOT NULL, `expires_at` INTEGER NOT NULL.

Indexes: `rate_limits_expiry` (expires_at); `sqlite_autoindex_rate_limits_1` (key) UNIQUE [constraint].

### `recruitment_applications`

`reference` TEXT PK1 NOT NULL, `stage` TEXT, `note` TEXT NOT NULL, `version` INTEGER NOT NULL.

Indexes: `sqlite_autoindex_recruitment_applications_1` (reference) UNIQUE [constraint].

### `recruitment_events`

`id` TEXT PK1 NOT NULL, `owner_id` TEXT NOT NULL, `actor_id` TEXT, `job_id` TEXT, `target_id` TEXT NOT NULL, `kind` TEXT NOT NULL, `details` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `recruitment_events_job` (job_id, created_at, id); `recruitment_events_owner` (owner_id, created_at, id); `sqlite_autoindex_recruitment_events_1` (id) UNIQUE [constraint].

### `recruitment_interviews`

`id` TEXT PK1 NOT NULL, `reference` TEXT NOT NULL, `starts_at` TEXT NOT NULL, `minutes` INTEGER NOT NULL, `kind` TEXT NOT NULL, `location` TEXT NOT NULL, `state` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `recruitment_interviews_active` (reference) UNIQUE PARTIAL; `sqlite_autoindex_recruitment_interviews_1` (id) UNIQUE [constraint].

### `recruitment_jobs`

`job_id` TEXT PK1 NOT NULL, `state` TEXT NOT NULL, `expires_at` TEXT, `published_at` TEXT, `moderation_note` TEXT NOT NULL.

Indexes: `sqlite_autoindex_recruitment_jobs_1` (job_id) UNIQUE [constraint].

### `rental_inquiries`

`id` TEXT PK1 NOT NULL, `property_kind` TEXT NOT NULL, `property_id` TEXT NOT NULL, `tracking_code` TEXT NOT NULL, `private_token` TEXT NOT NULL, `property_title` TEXT, `guest_name` TEXT NOT NULL, `contact` TEXT NOT NULL, `request_type` TEXT NOT NULL, `desired_start_date` TEXT, `desired_duration_text` TEXT, `proposed_visit_date` TEXT, `notes` TEXT, `status` TEXT NOT NULL, `admin_notes` TEXT, `created_at` TEXT NOT NULL, `updated_at` TEXT NOT NULL, `residents_count` INTEGER, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `rental_inquiries_status` (status, created_at); `rental_inquiries_sort` (sort_order); `sqlite_autoindex_rental_inquiries_3` (id) UNIQUE [constraint]; `sqlite_autoindex_rental_inquiries_2` (private_token) UNIQUE [constraint]; `sqlite_autoindex_rental_inquiries_1` (tracking_code) UNIQUE [constraint].

### `rental_owner_accounts`

`user_id` TEXT PK1, `status` TEXT NOT NULL, `version` INTEGER NOT NULL, `organization` TEXT NOT NULL, `bio` TEXT NOT NULL, `city` TEXT NOT NULL, `created_at` TEXT NOT NULL, `updated_at` TEXT NOT NULL.

Indexes: `sqlite_autoindex_rental_owner_accounts_1` (user_id) UNIQUE [constraint].

### `rental_owner_events`

`id` TEXT PK1, `owner_id` TEXT, `actor_id` TEXT, `property_id` TEXT, `kind` TEXT NOT NULL, `details` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `rental_owner_events_owner` (owner_id, created_at, id); `sqlite_autoindex_rental_owner_events_1` (id) UNIQUE [constraint].

### `rental_owner_inquiry_access`

`inquiry_id` TEXT PK1, `owner_id` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `rental_owner_inquiries_owner` (owner_id, inquiry_id); `sqlite_autoindex_rental_owner_inquiry_access_1` (inquiry_id) UNIQUE [constraint].

### `rental_owner_media`

`asset_id` TEXT PK1, `property_id` TEXT NOT NULL, `property_kind` TEXT NOT NULL, `owner_id` TEXT NOT NULL.

Indexes: `rental_owner_media_owner` (owner_id, property_id); `sqlite_autoindex_rental_owner_media_1` (asset_id) UNIQUE [constraint].

### `rental_owner_properties`

`property_id` TEXT PK1, `property_kind` TEXT NOT NULL, `owner_id` TEXT, `version` INTEGER NOT NULL, `accepts_inquiries` INTEGER NOT NULL, `assigned_at` TEXT NOT NULL.

Indexes: `rental_owner_properties_owner` (owner_id, property_id); `sqlite_autoindex_rental_owner_properties_1` (property_id) UNIQUE [constraint].

### `reviews`

`id` TEXT PK1 NOT NULL, `hostel_id` TEXT NOT NULL, `property_kind` TEXT NOT NULL, `booking_id` TEXT, `legacy_booking_id` TEXT, `hostel_name` TEXT, `guest_name` TEXT, `comment` TEXT NOT NULL, `status` TEXT NOT NULL, `admin_reply` TEXT, `created_at` TEXT NOT NULL, `rating` INTEGER NOT NULL, `scores` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `reviews_booking` (booking_id); `reviews_public` (status, hostel_id, created_at); `reviews_sort` (sort_order); `sqlite_autoindex_reviews_1` (id) UNIQUE [constraint].

### `room_translations`

`hostel_id` TEXT PK1 NOT NULL, `room_id` TEXT PK2 NOT NULL, `language` TEXT PK3 NOT NULL, `field` TEXT PK4 NOT NULL, `value` TEXT NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `room_translations_sort` (sort_order); `sqlite_autoindex_room_translations_1` (hostel_id, room_id, language, field) UNIQUE [constraint].

### `room_types`

`hostel_id` TEXT PK1 NOT NULL, `id` TEXT PK2 NOT NULL, `property_kind` TEXT NOT NULL, `type` TEXT NOT NULL, `booking_unit` TEXT, `total_beds_or_rooms` INTEGER NOT NULL, `max_guests_per_unit` INTEGER, `price_per_night_amd` INTEGER NOT NULL, `pricing_rules` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `room_types_price` (hostel_id, price_per_night_amd); `room_types_sort` (sort_order); `sqlite_autoindex_room_types_1` (hostel_id, id) UNIQUE [constraint].

### `runtime_environment`

`id` INTEGER PK1, `environment` TEXT NOT NULL.

Indexes: none.

### `saved_jobs`

`user_id` TEXT PK1 NOT NULL, `job_id` TEXT PK2 NOT NULL, `title` TEXT NOT NULL, `company` TEXT NOT NULL, `location` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `sqlite_autoindex_saved_jobs_1` (user_id, job_id) UNIQUE [constraint].

### `saved_places`

`user_id` TEXT PK1 NOT NULL, `place` TEXT PK2 NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `saved_places_sort` (sort_order); `sqlite_autoindex_saved_places_1` (user_id, place) UNIQUE [constraint].

### `schema_migrations`

`version` INTEGER PK1, `applied_at` TEXT NOT NULL.

Indexes: none.

### `service_categories`

`id` TEXT PK1, `slug` TEXT NOT NULL, `icon` TEXT NOT NULL, `sort_order` INTEGER NOT NULL, `is_active` INTEGER NOT NULL, `name_json` TEXT NOT NULL, `version` INTEGER NOT NULL.

Indexes: `sqlite_autoindex_service_categories_2` (slug) UNIQUE [constraint]; `sqlite_autoindex_service_categories_1` (id) UNIQUE [constraint].

### `service_listings`

`id` TEXT PK1, `slug` TEXT NOT NULL, `category_id` TEXT NOT NULL, `is_active` INTEGER NOT NULL, `is_featured` INTEGER NOT NULL, `is_verified` INTEGER NOT NULL, `allow_booking_request` INTEGER NOT NULL, `title_json` TEXT NOT NULL, `short_description_json` TEXT NOT NULL, `description_json` TEXT NOT NULL, `address_json` TEXT NOT NULL, `working_hours_json` TEXT NOT NULL, `price_range_json` TEXT NOT NULL, `cover_image` TEXT NOT NULL, `gallery_json` TEXT NOT NULL, `phone` TEXT NOT NULL, `whatsapp` TEXT NOT NULL, `telegram` TEXT NOT NULL, `instagram` TEXT NOT NULL, `website` TEXT NOT NULL, `city` TEXT NOT NULL, `district` TEXT NOT NULL, `map_url` TEXT NOT NULL, `latitude` REAL, `longitude` REAL, `languages_json` TEXT NOT NULL, `highlights_json` TEXT NOT NULL, `search_text` TEXT NOT NULL, `version` INTEGER NOT NULL, `created_at` TEXT NOT NULL, `updated_at` TEXT NOT NULL.

Indexes: `service_listings_cover` (cover_image); `service_listings_city` (city, is_active); `service_listings_public` (is_active, is_featured, category_id, updated_at); `sqlite_autoindex_service_listings_2` (slug) UNIQUE [constraint]; `sqlite_autoindex_service_listings_1` (id) UNIQUE [constraint].

### `service_provider_accounts`

`user_id` TEXT PK1, `status` TEXT NOT NULL, `business_name` TEXT NOT NULL, `bio` TEXT NOT NULL, `city` TEXT NOT NULL, `version` INTEGER NOT NULL, `created_at` TEXT NOT NULL, `updated_at` TEXT NOT NULL.

Indexes: `sqlite_autoindex_service_provider_accounts_1` (user_id) UNIQUE [constraint].

### `service_provider_events`

`id` TEXT PK1, `owner_id` TEXT, `actor_id` TEXT, `service_id` TEXT, `kind` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `service_provider_events_owner` (owner_id, created_at); `sqlite_autoindex_service_provider_events_1` (id) UNIQUE [constraint].

### `service_provider_listings`

`service_id` TEXT PK1, `owner_id` TEXT, `version` INTEGER NOT NULL.

Indexes: `service_provider_listings_owner` (owner_id, service_id); `sqlite_autoindex_service_provider_listings_1` (service_id) UNIQUE [constraint].

### `service_provider_media`

`asset_id` TEXT PK1, `service_id` TEXT NOT NULL, `owner_id` TEXT NOT NULL.

Indexes: `service_provider_media_owner` (owner_id, service_id); `sqlite_autoindex_service_provider_media_1` (asset_id) UNIQUE [constraint].

### `service_provider_request_access`

`reference` TEXT PK1, `owner_id` TEXT NOT NULL.

Indexes: `service_provider_requests_owner` (owner_id, reference); `sqlite_autoindex_service_provider_request_access_1` (reference) UNIQUE [constraint].

### `service_requests`

`reference` TEXT PK1, `request_id` TEXT NOT NULL, `fingerprint` TEXT NOT NULL, `service_id` TEXT NOT NULL, `title_json` TEXT NOT NULL, `name` TEXT NOT NULL, `contact` TEXT NOT NULL, `preferred_date` TEXT NOT NULL, `note` TEXT NOT NULL, `status` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `service_requests_listing` (service_id, status, created_at); `sqlite_autoindex_service_requests_2` (request_id) UNIQUE [constraint]; `sqlite_autoindex_service_requests_1` (reference) UNIQUE [constraint].

### `service_verification_reviews`

`id` TEXT PK1, `service_id` TEXT NOT NULL, `reviewer_id` TEXT NOT NULL, `verified` INTEGER NOT NULL, `evidence` TEXT NOT NULL, `created_at` TEXT NOT NULL.

Indexes: `service_verification_service` (service_id, created_at); `sqlite_autoindex_service_verification_reviews_1` (id) UNIQUE [constraint].

### `sessions`

`token_hash` TEXT PK1, `user_id` TEXT NOT NULL, `expires_at` INTEGER NOT NULL.

Indexes: `sessions_user` (user_id); `sessions_expiry` (expires_at); `sqlite_autoindex_sessions_1` (token_hash) UNIQUE [constraint].

### `support_messages`

`thread_id` TEXT PK1 NOT NULL, `id` TEXT PK2 NOT NULL, `at` TEXT NOT NULL, `actor_id` TEXT, `role` TEXT, `text` TEXT NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `support_messages_sort` (sort_order); `sqlite_autoindex_support_messages_1` (thread_id, id) UNIQUE [constraint].

### `support_threads`

`id` TEXT PK1 NOT NULL, `booking_id` TEXT NOT NULL, `category` TEXT NOT NULL, `status` TEXT NOT NULL, `created_at` TEXT NOT NULL, `updated_at` TEXT NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `support_threads_booking` (booking_id, status); `support_threads_sort` (sort_order); `sqlite_autoindex_support_threads_1` (id) UNIQUE [constraint].

### `tour_bookings`

`reference` TEXT PK1, `request_id` TEXT NOT NULL, `fingerprint` TEXT NOT NULL, `tour_id` TEXT NOT NULL, `title` TEXT NOT NULL, `organizer` TEXT NOT NULL, `price` INTEGER, `name` TEXT NOT NULL, `contact` TEXT NOT NULL, `travel_date` TEXT NOT NULL, `guests` INTEGER NOT NULL, `notes` TEXT NOT NULL, `created_at` TEXT NOT NULL, `status` TEXT NOT NULL.

Indexes: `tour_bookings_capacity` (tour_id, travel_date, status); `sqlite_autoindex_tour_bookings_2` (request_id) UNIQUE [constraint]; `sqlite_autoindex_tour_bookings_1` (reference) UNIQUE [constraint].

### `tour_listings`

`id` TEXT PK1, `owner_id` TEXT NOT NULL, `title` TEXT NOT NULL, `organizer` TEXT NOT NULL, `destination` TEXT NOT NULL, `departure` TEXT NOT NULL, `schedule` TEXT NOT NULL, `duration` TEXT NOT NULL, `description` TEXT NOT NULL, `contact` TEXT NOT NULL, `price` INTEGER, `published` INTEGER NOT NULL, `hidden` INTEGER NOT NULL, `version` INTEGER NOT NULL, `created_at` TEXT NOT NULL, `approved` INTEGER NOT NULL, `capacity` INTEGER NOT NULL.

Indexes: `sqlite_autoindex_tour_listings_1` (id) UNIQUE [constraint].

### `unit_block_units`

`block_id` TEXT PK1 NOT NULL, `hostel_id` TEXT NOT NULL, `room_id` TEXT NOT NULL, `unit_id` TEXT PK2 NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `unit_block_units_sort` (sort_order); `sqlite_autoindex_unit_block_units_1` (block_id, unit_id) UNIQUE [constraint].

### `unit_blocks`

`id` TEXT PK1 NOT NULL, `hostel_id` TEXT NOT NULL, `room_type_id` TEXT NOT NULL, `from` TEXT, `to` TEXT, `reason` TEXT, `created_at` TEXT, `released_at` TEXT, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `unit_blocks_inventory` (hostel_id, room_type_id, released_at, from, to); `unit_blocks_sort` (sort_order); `sqlite_autoindex_unit_blocks_2` (id, hostel_id, room_type_id) UNIQUE [constraint]; `sqlite_autoindex_unit_blocks_1` (id) UNIQUE [constraint].

### `user_credentials`

`user_id` TEXT PK1 NOT NULL, `hash` TEXT NOT NULL, `salt` TEXT NOT NULL, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `user_credentials_sort` (sort_order); `sqlite_autoindex_user_credentials_1` (user_id) UNIQUE [constraint].

### `users`

`id` TEXT PK1 NOT NULL, `email` TEXT NOT NULL, `name` TEXT NOT NULL, `role` TEXT NOT NULL, `phone` TEXT, `created_at` TEXT NOT NULL, `email_verified_at` TEXT, `language` TEXT, `is_active` INTEGER NOT NULL, `must_change_password` INTEGER, `email_notifications` INTEGER, `extras_json` TEXT NOT NULL, `sort_order` REAL NOT NULL.

Indexes: `users_admin_recent` (created_at, id); `users_sort` (sort_order); `sqlite_autoindex_users_2` (id) UNIQUE [constraint]; `sqlite_autoindex_users_1` (email) UNIQUE [constraint].

## Verification limits

The schema is fresh local, not a migrated live legacy database. Native migration and backup tests independently exercised representative old schemas and recovery fixtures. A clean schema cannot prove historical production-data consistency, compatible real SQLite version, live WAL behavior, or correct operational backup paths.
