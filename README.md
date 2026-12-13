# HelloPoetry frontend

React/TypeScript single-page application for discovering, reading and writing poetry. It is
maintained as a Git repository separate from the backend.

## Start here

1. Follow [onboarding](docs/onboarding.md) to install dependencies, set `VITE_API_URL` and start the
   UI with the API.
2. Read [architecture](docs/architecture.md) to find feature ownership and current dependency rules.
3. See [flows](docs/flows.md) for session, CSRF, poem creation and persistence.
4. Use [testing](docs/testing.md) to select checks and understand test side effects.
5. See [deployment facts](docs/deployment.md) for Vite build and the checked-in Vercel rewrite.
6. Read [contributing](CONTRIBUTING.md) and the
   [ADR status index](architecture-analysis/adrs/README.md) before larger changes.

## At a glance

- Source areas: `src/app/`, `src/core/`, `src/features/`, `src/test-support/`.
- Features: auth, feed, friends, interactions, moderation, notifications, poems and users.
- API modules: `src/core/api/`; runtime API base is `VITE_API_URL` including `/api/v1`.
- `bun run dev` starts Vite; `bun run check:static` is the local static gate.
- Frontend Playwright tests usually mock API. Integrated E2E uses a disposable backend/database and
  explicit confirmation; see its dedicated guide.
