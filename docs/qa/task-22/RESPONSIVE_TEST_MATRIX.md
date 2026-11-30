# Responsive and browser coverage

| Browser suite | Viewports / scope | Status |
|---|---|---|
| Broad Chromium responsive | 320, 360, 390, 430, 640, 768, 820, 980, 1024, 1280, 1366, 1440, 1920; four locales, light/dark, public pages and authenticated admin/manager/traveler; actual header alignment, overflow and modal/forms | CI pending |
| Focused Chromium and Firefox | 320, 360, 390, 430, 640, 768, 820, 1024, 1366, 1920; translator, four locales, light/dark, keyboard, touch-enabled context, dialog overflow and network error | CI pending |
| WebKit iPad | Existing iPad search/date flow portrait/landscape, browser emulation | CI pending |
| Other provider dashboards | Existing isolated staging admin, moderation, rental owner, service provider, employer, seeker, roles and mobile/tablet/desktop layouts | CI pending |
| Services directory/details; hero; header | Dedicated existing Chromium layout and behavior scripts | CI pending |

The broad audit detects document and out-of-bounds element overflow and header overlap; intentionally clipped/scrollable elements and closed details excluded. Dedicated checks cover field bounds, responsive tables, date controls, mobile sidebar, hero/listing navigation, theme persistence, and reduced-motion behavior. 1920 added to broad suite; jobs, tours, services, about, rules and privacy added to its public routes. Exact runtime counts will be recorded from CI. All phone/tablet tests are software viewport/touch emulation, not physical Android/iPhone/iPad tests. Firefox focused translator matrix is not a claim of every dashboard on Firefox; WebKit iPad coverage is narrower than Chromium.
