# Database schema

```mermaid
erDiagram
  USERS ||--o{ RESIDENCY_CASES : owns
  USERS ||--o| RESIDENCY_SPECIALISTS : holds
  RESIDENCY_SPECIALISTS o|--o{ RESIDENCY_CASES : assigned
  RESIDENCY_SERVICES ||--o{ RESIDENCY_SERVICE_REVISIONS : versions
  RESIDENCY_SERVICE_REVISIONS ||--o{ RESIDENCY_CASES : snapshots
  RESIDENCY_CASES ||--o| RESIDENCY_APPLICATION_INTAKE : stores
  RESIDENCY_CASES ||--o{ RESIDENCY_CASE_REQUIREMENTS : requests
  RESIDENCY_CASE_REQUIREMENTS ||--o{ RESIDENCY_DOCUMENTS : versions
  RESIDENCY_CASES ||--o{ RESIDENCY_QUOTATIONS : prices
  RESIDENCY_QUOTATIONS ||--o{ RESIDENCY_PAYMENTS : records
```

Dedicated tables also store availability intervals, appointments, staff tasks, messages, official events, reminders, in-app notifications, privacy requests and append-only audit events. Localized text belongs to service or case requirement revisions. Payment amounts are validated integer AMD. Owner and request UUID pairs are unique. SQL indexes support case lists, chronology, document associations, appointment lookups and reminder processing.

Intake uses a dedicated one-to-one table with a case foreign key. The additive migration leaves existing cases and drafts intact. Drafts can hold partial data. Final submission requires name, nationality, current country, Armenian permit status and request details, plus a contact number for phone consultations. Earlier submissions can be reviewed without an intake row. Intake data is returned only by authorized case detail endpoints.
