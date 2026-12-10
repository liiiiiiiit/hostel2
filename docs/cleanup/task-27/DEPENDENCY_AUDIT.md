# Dependency audit

| Direct dependency at baseline | Role and decision |
| --- | --- |
| `@google/genai` | Keep. Optional live translation through `server/api.ts`. |
| `@libsql/client` | Keep. Database, CLI, integration tests, worker and restore support. |
| `@tailwindcss/vite` | Keep. Vite Tailwind integration in `vite.config.ts`. |
| `@vercel/blob` | Keep. Alternate media backend and restore support in `server/media.ts` and `scripts/backup.ts`. |
| `@vitejs/plugin-react` | Keep. React plugin in `vite.config.ts`. |
| `dotenv` | Keep. Runtime configuration in the server, worker and operational scripts. |
| `express` | Keep. Runtime HTTP server and middleware. |
| `lucide-react` | Keep. Frontend icons. |
| `motion` | Keep. UI animation. |
| `react` | Keep. React components and hooks. |
| `react-dom` | Keep. Client bootstrapping in `src/main.tsx`. |
| `sharp` | Keep. Validating and optimizing real image uploads. |
| `vite` | Keep. Production build, middleware in development and hosted preview. |
| `zod` | Keep. API, marketing and module validation. |
| `@types/express` | Keep. Express type signatures and compiler checks. |
| `@types/node` | Keep. Node built-ins, runtime types, tests and scripts. |
| `@types/react` | Keep. React and JSX types. |
| `@types/react-dom` | Keep. Client DOM bootstrapping types. |
| `autoprefixer` | Remove. No config, import or workflow registers it. The active Vite and Tailwind CSS pipeline uses Lightning CSS. |
| `esbuild` | Remove direct declaration. No first-party binding or executable uses it directly. Vite 8 advertises an optional peer and `tsx` still supplies `esbuild@0.28.2` transitively. |
| `playwright-core` | Keep. Browser regression entry points import it. |
| `tailwindcss` | Keep. CSS imports and Tailwind build. |
| `tsx` | Keep. Server, worker, tests, DB, release and operational commands. |
| `typescript` | Keep. Root and Vercel API lint/type checks. |
| `@vercel/oidc` override | Keep. This is an override for the Blob/OIDC dependency chain, with `@vercel/cli-config` pinned to `0.3.7`. |

`npm uninstall --package-lock-only --ignore-scripts autoprefixer esbuild` updated both manifests. Clean `npm ci --include=dev` installed 233 packages before and 223 after on this platform. Direct runtime entries remain 14. Direct development entries fell from 10 to 8. See the registry audit result in [test results](REGRESSION_TEST_RESULTS.md).
