# Case workflow

```mermaid
flowchart TD
  Draft --> Submitted
  Submitted --> Review
  Review --> Consultation
  Review --> Documents
  Consultation --> Documents
  Documents --> Preparation
  Preparation --> Ready
  Ready --> Authority
  Authority --> Outcome
  Outcome --> Completed
  Review --> Hold
  Review --> Withdrawn
  Completed --> Archived
```

The full allowed-transition map is in `src/types/residency.ts`. Document corrections, additional information, quotation and payment stages are explicit. Internal state, recorded government state and financial balance have independent columns. Internal completion can occur when administrative assistance ends without a decision. Authority transitions require a reviewed case document and an explicit operator attestation. Case references are labels for authenticated users. Retrying confirmed submission returns the original reference.
