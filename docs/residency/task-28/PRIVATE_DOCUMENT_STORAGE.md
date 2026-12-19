# Private document storage

Uploads require the administrator feature flag, operator readiness, an email-verified owner, a specific checklist item, an eligible case state and an available local scanner. Allowed formats are PDF, PNG and JPEG with signature checks, an 8 MiB limit, rate limiting and per-uploader quota. The scanner receives bytes over standard input. A rejected or unavailable scan never attaches or delivers the file. There is no manual quarantine release.

Approved scans are stored under random file keys in a 0700 directory outside web roots. Files are 0600, AES-256-GCM encrypted, authenticated with MIME and storage key, and versioned per requirement. Download repeats live authorization, decrypts the contents and records the access event before sending an attachment with no-store and sandbox headers.

The test suite checks the scanner result boundaries using process substitutes and verifies encryption, download, reassignment and recovery using synthetic bytes. Real sample scanning, key custody and a production restore drill are separate readiness gates.
