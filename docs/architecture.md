# Frontend architecture

## Current application

The frontend is a React 19/TypeScript SPA bundled by Vite. Product code is feature-first. The
current implementation—not the older ADR folder layouts—is the source for the directory and import
rules below. The structural verifier is `architecture-analysis/src/checks/check-structure.mjs`;
dependency analysis is configured in `.dependency-cruiser.cjs`.

```mermaid
flowchart LR
  Main[src/main.tsx] --> App[app bootstrap/providers/routes]
  App --> Core[core APIs, ports, stores, UI]
  App --> Features[feature pages and public APIs]
  Features --> Core
  Features -->|cross-feature public contracts only| Other[other feature public modules]
  App -->|bootstrap only| Adapters[feature-owned adapters]
  Core -->|HTTP credentials + CSRF| API[Backend /api/v1]
```

## Directories and ownership

| Path                                                                        | Responsibility                                                                           |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `src/main.tsx`                                                              | Thin Vite entry.                                                                         |
| `src/app/bootstrap/`                                                        | Mount app and register feature adapters/ports before listeners/render.                   |
| `src/app/providers/`                                                        | Query, Chakra and color-mode provider setup.                                             |
| `src/app/layouts/`                                                          | Navigation shell and page loading.                                                       |
| `src/app/routes/`                                                           | Lazy route table, error boundary, route tests and prefetch.                              |
| `src/core/api/`                                                             | Endpoint modules, API contracts and query keys grouped by resource.                      |
| `src/core/ports/`                                                           | Narrow contracts that decouple core or a consuming feature from provider implementation. |
| `src/core/stores/`, `events/`, `components/`, `pages/`, `themes/`, `utils/` | Shared state, events, UI, theme, errors and utilities.                                   |
| `src/features/<feature>/use-cases/<flow>/`                                  | Feature-owned pages, components, hooks and flow behavior.                                |
| `src/features/<feature>/public/`                                            | Modules intended for imports by app or another feature.                                  |
| `src/features/<feature>/internal/`                                          | Private sharing within one feature.                                                      |
| `src/features/<feature>/adapters/`                                          | Implementations of core ports, owned by the provider feature.                            |
| `src/test-support/`                                                         | Cross-suite test fixtures only.                                                          |

Current features are `auth`, `feed`, `friends`, `interactions`, `moderation`, `notifications`,
`poems`, and `users`. The structure check permits only `adapters/`, `internal/`, `public/`, and
`use-cases/` at a feature root. Flow directories use kebab-case. Not every permitted folder is
required. A route page is commonly named `Page.tsx` under a use-case, but the structure checker does
not require it.

## Dependency rules enforced locally

- `core/` cannot import `app/` or `features/`.
- A feature may depend on core and another feature's `public/` tree. Imports from another feature's
  `internal/`, `adapters/` or `use-cases/` are blocked.
- Feature code cannot import app composition.
- App may import feature public APIs, feature use-case `Page.tsx` route entries, and feature
  adapters. Only `app/bootstrap/` may import feature adapters.
- Test support may be imported by tests, not production source.
- Kebab-case feature and use-case folder naming is checked. The structure checker restricts
  root/app/feature folders; see its code for the precise allowed set.
- Dependency-cruiser currently treats cycles/orphans at configured warning severity; the dependency
  summary checker blocks error findings and stale legacy exceptions.

Run `bun run check:architecture` to validate the current rules. `bun run metrics` is informational
and writes generated reports; it is not the architecture gate.

## Cross-feature ports

Use a port when one feature needs another feature's API/query/cache behavior without importing
provider internals. Define the contract under `src/core/ports/`, implement it in the provider
feature's `adapters/`, and register it in `src/app/bootstrap/registerApplicationDependencies.ts`.
For example, `core/ports/authSession.ts` is implemented by
`features/auth/adapters/authSessionPort.ts`. Do not create a port just for symmetry: imports from
another feature's `public/` API are already an allowed contract.

## Adding a feature or route

1. Place behavior in the existing owning feature; create a feature only for a distinct product
   capability.
2. Add a kebab-case use-case folder when the flow has independent ownership.
3. Keep shared code in `internal/` if only flows in that feature use it; use `public/` only when
   there is a real consumer outside the feature.
4. Put shared integrations/adapters in their owning feature and register them at app bootstrap.
5. For a route, add the feature page, lazy entry in `app/routes/router.tsx`, matching route test and
   any justified prefetch rule.
6. Add colocated tests and run the checks in `testing.md`.

Avoid making architectural changes merely to match older ADR examples. See the
[ADR index](../architecture-analysis/adrs/README.md) for historical decisions and their current
status.
