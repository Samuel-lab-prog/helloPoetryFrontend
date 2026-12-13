# Agent instructions — frontend

These instructions apply inside `frontend/`; the backend is a separate repository. Read the
task-relevant canonical guide:

- [Onboarding](docs/onboarding.md)
- [Architecture and current boundaries](docs/architecture.md)
- [Flows](docs/flows.md)
- [Test commands and effects](docs/testing.md)
- [Build/deployment facts](docs/deployment.md)
- [Contribution workflow](CONTRIBUTING.md)

## Operational rules

- Preserve user changes and untracked artifacts. Inspect `git status` before and after work.
- Do not put secrets in `VITE_*` variables; they are embedded in browser code.
- Use the current public-contract boundary. Do not apply old ADR folder layouts that the current
  checker supersedes.
- Keep feature implementation within its owning feature; consumers use focused modules from that
  feature's `public/` tree. App bootstrap registers global event listeners only.
- Do not run fixers, generators, build, metrics or E2E as read-only checks. They can modify files,
  create artifacts or start disposable services.
- Before integrated E2E, read `e2e/integrated/README.md`; it requires explicit confirmation and runs
  backend migrations against a disposable Compose database.
- `bun run check:static` is the non-build static gate. Check `docs/testing.md` for current script
  scope.

## CI and deployment claims

No CI workflow or live deployment configuration was found in this checkout. Do not state that a
local check blocks merges or that Vercel deployment is active unless externally verified.
