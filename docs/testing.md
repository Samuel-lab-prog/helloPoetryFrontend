# Frontend checks and tests

Run commands from `frontend/`.

## Static checks

```sh
bun run lint
bun run format
bun run typecheck
bun run check:architecture
bun run check:static
```

`check:static` runs lint, Prettier check, architecture checks and TypeScript checks. It does not
build production assets. `check:architecture` validates structure, policy tests and resolved
dependency graph. `bun run metrics` writes `cloc.json` and `depcruise.json`; it is exploratory, not
the gate.

## Automated tests

```sh
bun run test:run
bun run test:e2e
bun run typecheck:e2e
```

Vitest tests use colocated files and helpers under `tests/` folders. Frontend Playwright scenarios
generally mock the API; consult `playwright.config.ts` and each spec for scope.
`test:e2e:integrated` is different: it builds the frontend, starts backend plus disposable
PostgreSQL using Docker Compose, applies migrations and requires the exact explicit confirmation
described in [`e2e/integrated/README.md`](../e2e/integrated/README.md). It is not a routine
read-only check. `test:e2e:cleanup` tests cleanup logic with Docker mocked and does not start
Docker.

## Source of truth and side effects

Use `package.json` for current script definitions. `lint:fix`, `format:fix`, `generate`, `barrels`,
`generate:api`, `build`, and `metrics` may write files. `test:run` and Playwright may write result
artifacts; do not overwrite or discard existing artifacts without checking Git status.

`bun run generate` runs `chakra typegen ./src/core/themes/main.ts --strict` and generates the
project's Chakra theme typings. It is required by `.github/workflows/ci.yml`, which runs it before
lint, typecheck and build. Therefore `@chakra-ui/cli` is needed for CI and local theme type
generation; it is not part of the frontend production dependency set. The inherited Zod advisory in
this development-only CLI path and its compatibility constraint are recorded in
[`backend/docs/security.md`](../../backend/docs/security.md) and the detailed
[`backend/docs/release/zod-risk-acceptance.md`](../../backend/docs/release/zod-risk-acceptance.md).
The project owner accepted the residual temporarily on 2026-12-13, with mandatory review by
2027-01-12; this does not imply the vulnerability is absent.

The frontend package includes an Orval dependency and `generate:api` script, but no Orval config was
found in this checkout; current hand-maintained API modules are under `src/core/api/`. `api.json` is
present, but automated sync with backend OpenAPI is not confirmed. Do not treat generation as a
documented reliable workflow until configuration is verified.

## CI status

The repository contains [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). It installs the
frozen Bun lockfile, generates Chakra theme typings, runs lint, formatting and architecture checks,
unit tests, TypeScript checks and a production build. It does not run the integrated PostgreSQL E2E
profile. Remote branch protection and required-check settings cannot be verified from repository
files.
