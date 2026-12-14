# Frontend build and deployment facts

This guide distinguishes checked-in configuration from production process. No active hosting
project, CI deployment, environment settings, domain, release approval, or rollback procedure could
be confirmed from this repository.

## Production build

```sh
bun run build
bun run preview
```

Vite writes production assets to `dist/`. The build requires the appropriate `VITE_API_URL` at build
time because Vite variables are embedded in the browser bundle. Never put secrets in `VITE_*`
variables.

`VITE_ERROR_TELEMETRY_URL` is optional and must remain unset in the initial deployment. Without it,
the application keeps its local error page and console logging but does not send route-error
telemetry to an external endpoint. If a future deployment configures it, approve the endpoint and
the route/error payload first; `VITE_` values are public in the generated client bundle.

## Hosting configuration present

`vercel.json` rewrites extensionless application routes to `/`, while leaving `/assets/` and other
file paths to resolve as files (including a proper 404 for missing hashed chunks). HTML route
responses are marked `Cache-Control: no-cache` so clients revalidate the entry document after a
deployment. The app also retries a failed Vite dynamic import with one guarded page reload per 30
seconds, covering a tab that still holds an older deployment's route code. This is evidence of
Vercel-compatible routing configuration; it does not prove that a Vercel project or deployment
exists. `vite.config.ts` defines React/TS path plugins and manual vendor chunk grouping. There is no
frontend container or deployment workflow in this checkout.

## Release and backend coordination

The browser bundle must point at the API origin including `/api/v1`; the backend must allow the
deployed frontend origin and compatible cookie/CSRF settings. Exact production values and deployment
order are environment-specific and not versioned here. Coordinate API contract changes across the
separate frontend/backend repositories.

For the backend image behavior and database migration timing, see
[`backend/docs/deployment.md`](../../backend/docs/deployment.md) when the repositories are adjacent.
No rollback or production data migration policy is asserted by this documentation.
