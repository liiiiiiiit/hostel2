# Known limitations and release gates

- Physical iPhone, iPad and Android hardware, on-screen keyboard behavior, and assistive technology usability need owner testing. Actual browser engines in CI are not physical devices.
- Not a formal WCAG 2.2 AA certification. Representative keyboard and contrast checks do not establish compliance of every existing form or custom control.
- This is an admin workspace evolution: the common layout, table and control styling cover specialized workspaces, but not every multi-step editor has had an independent field reorganization or unsaved-change warning. Existing native confirmation/prompt flows and existing validators are intentionally preserved where risky to change.
- Direct registry links and existing contextual notes/reports are supported. A generic private record drawer, cross-module relationship hydration, historical revenue charts, or active-account counts not in the existing API were not added. No fabricated statistics or unsupported screens.
- Column visibility is session-local to the current registry view; filters are not persisted across every specialized module. Full dataset queries remain server-side. No new generic import functionality.
- Existing global header retains theme/language/account controls. Top workspace header contains breadcrumb, title, actual environment and existing booking report; navigation search is in sidebar. No duplicate notification UI.
- No production modification or deployment. VPS staging acceptance has not been performed for TASK 25. Code/integration checks and disposable CI are not operational production acceptance; TASK 24 owner gates (MFA or approved compensating control, recent verified recovery, VPS TLS/firewall/worker/monitoring and owner decision) remain applicable.
