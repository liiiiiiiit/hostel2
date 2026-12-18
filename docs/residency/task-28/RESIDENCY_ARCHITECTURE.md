# Residency architecture

```mermaid
flowchart TD
  Public["Localized public catalog"] --> Projection["Published revisions"]
  Applicant["Applicant dashboard"] --> Session["YEREVANHUB session"]
  Specialist["Specialist workspace"] --> Session
  Admin["Central Administration"] --> Session
  Session --> Scope["Live ownership and assignment checks"]
  Scope --> SQLite["Residency relational tables"]
  Scope --> Evidence["Private encrypted evidence"]
  SQLite --> Worker["Notification and retention worker"]
```

The Express router owns all case reads and mutations. The central registry exposes service metadata only. The catalog projection feeds server-rendered metadata and the sitemap independently of the existing general application state. The same session cookie is used across roles. The admin workspace is lazy-loaded with the central panel. Runtime flags live in the database. Sensitive stages also require server operator gates.
