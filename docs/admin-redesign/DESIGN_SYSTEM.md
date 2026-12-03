# Admin workspace design system

Scoped CSS: `src/components/admin/admin-workspace.css`, activated by `.admin-workspace`, imported by the lazy admin layout. No new dependency, no global header replacement, no public theme-system duplication.

| Semantic token | Light | Dark |
|---|---|---|
| Canvas | `#F5F7F6` | `#101816` |
| Surface | `#FFFFFF` | `#1C2523` |
| Text | `#182C25` | `#EDF6F0` |
| Muted | `#50665D` | `#B4C8BF` |
| Border | `#D8E2DD` | `#3A4B44` |
| Primary | `#123E32` | `#39765B` |
| Secondary | `#245B48` | `#245B48` |
| Brand accent | `#C6A76A` | `#C6A76A` |
| Focus | `#996A18` | `#E4BB73` |

Status badges use explicit translated text in addition to neutral, success, warning or danger tones. Approved and published remain separate labels, not inferred from color. Icons use the installed Lucide React library. Existing `surface`, `field`, `button-primary`, `button-secondary`, dialogs, booking controls, and tables receive the common visual tokens only inside admin. Typical card radius 10px; control radius 7–8px; 44px minimum common buttons and text entry controls. The sidebar uses a 230–278px desktop column and 72px compact column; below 1024px, a drawer replaces it. Below 768px, a single table structure becomes a stacked card presentation with visible column labels and preserved accessibility roles. Reduced-motion preference respected. System fonts, RTL direction and existing theme persistence remain authoritative.

Components: `AdminWorkspaceLayout`, `AdminStatusBadge`, existing `DashboardStat`, `CentralAdminOverview`, `CentralAdminRecords`, `ModerationCenter`, and existing shared confirmation dialog. Registry column toggles apply only to the current display and never modify the server projection or exported file. All listed record rows are server-returned records, never a client-side substitute for full dataset filtering.

The shared rules harmonize existing editors; custom form-specific layouts, validation, native confirmations, and specialized status styles are maintained where changing them would risk workflows. The design system is an incremental evolution, not a wholesale replacement.
