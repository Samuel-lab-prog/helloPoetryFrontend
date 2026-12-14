# Frontend onboarding

This guide applies to the frontend repository (`frontend/`). The backend is a separate repository,
usually checked out beside it.

## Requirements and installation

Install Bun, then run from this directory:

```sh
bun install
```

## Configure the API

The HTTP client requires `VITE_API_URL` and fails when it is empty. It is the backend origin
**including** `/api/v1` (the API prefix configured by the backend). Set it in a local Vite
environment file such as `.env.development.local`; do not commit credentials or production URLs. The
The repository includes a safe `.env.example` with a placeholder API URL. Copy it to a local Vite
environment file and replace the placeholder; do not commit actual environment values or credentials.

`VITE_ERROR_TELEMETRY_URL` is optional and unset by default; the initial deployment must leave it
unset. When set, the generic error page sends the current path and route error details to that
external endpoint. Local error presentation and console logging continue without it. Only `VITE_`
variables are exposed to browser code; never put secrets in them.

## Run both repositories locally

1. Configure and start the backend using `backend/docs/onboarding.md`; its default API port is
   `5000`.
2. Set `VITE_API_URL` to the backend origin and `/api/v1` in the frontend's local Vite env file.
3. In this directory, run:

   ```sh
   bun run dev
   ```

Vite uses its default development server port unless overridden. The API must allow the frontend
origin through its CORS/CSRF configuration for authenticated browser operations. The concrete
origins and cookie mode depend on the local setup; configure them in backend environment rather than
hard-coding production values.

## Project orientation

- `src/main.tsx` hands off to `src/app/bootstrap/mountApplication.tsx`.
- `src/app/` owns providers, layout, routing, event-listener registration and route prefetch.
- `src/features/` contains product areas: auth, feed, friends, interactions, moderation,
  notifications, poems and users.
- `src/core/` contains shared API, UI, session state, themes and utilities.
- `src/test-support/` contains fixtures for tests; production code must not import it.
- `e2e/` contains frontend Playwright flows. Integrated E2E instructions are in
  `e2e/integrated/README.md`.

See [architecture](architecture.md), [flows](flows.md), [testing](testing.md), and
[deployment](deployment.md) before changing the application.
