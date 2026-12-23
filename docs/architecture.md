# Frontend architecture

## Current application

The frontend is a React 19/TypeScript SPA bundled by Vite. Product code is feature-first. The
current implementation and the local structure/dependency checks define the rules below.

```mermaid
flowchart LR
  Main[src/main.tsx] --> App[app bootstrap/providers/routes]
  App --> Core[core APIs, session state, UI]
  App --> Features[feature pages and public APIs]
  Features --> Core
  Features -->|cross-feature public modules| Other[other feature public APIs]
  Core -->|HTTP credentials + CSRF| API[Backend /api/v1]
```

## Directories and ownership

| Path                                                                        | Responsibility                                                              |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `src/main.tsx`                                                              | Thin Vite entry.                                                            |
| `src/app/bootstrap/`                                                        | Mount the application and register global event listeners before rendering. |
| `src/app/providers/`                                                        | Query, Chakra and color-mode provider setup.                                |
| `src/app/layouts/`                                                          | Navigation shell and page loading.                                          |
| `src/app/routes/`                                                           | Lazy route table, error boundary, route tests and prefetch.                 |
| `src/core/api/`                                                             | Endpoint modules, API contracts and query keys grouped by resource.         |
| `src/core/stores/`, `events/`, `components/`, `pages/`, `themes/`, `utils/` | Shared state, events, UI, errors, theme and utilities.                      |
| `src/features/<feature>/use-cases/<flow>/`                                  | Feature pages, components, hooks and flow behavior.                         |
| `src/features/<feature>/public/`                                            | Focused modules intended for app or cross-feature imports.                  |
| `src/features/<feature>/internal/`                                          | Private sharing within one feature.                                         |
| `src/test-support/`                                                         | Cross-suite test fixtures only.                                             |

Current features are `auth`, `feed`, `friends`, `interactions`, `moderation`, `notifications`,
`poems`, and `users`. Feature roots allow only `internal/`, `public/`, and `use-cases/`; these
folders are optional. Flow directories use kebab-case. A route page is commonly named `Page.tsx`,
but the structure check does not require it. At the flow root, only `Page.tsx` and `Page.test.tsx`
are allowed. Flow subdirectories may be `components/`, `hooks/`, `schemas/`, `utils/` or `tests/`.

## Dependency rules enforced locally

- `core/` cannot import `app/` or `features/`.
- A feature may depend on core and another feature's `public/` tree. Imports from another feature's
  `internal/` or `use-cases/` are blocked.
- Feature code cannot import app composition.
- App may import feature public APIs and feature use-case `Page.tsx` route entries.
- Test support may be imported by tests, not production source.
- Within a feature, flows share implementation through `internal/` or `public/`. Direct imports
  between flows are blocked. The poem admin page has three explicit exceptions for composing the
  create and manage forms.
- Public modules cannot depend on use-case implementation. Production modules cannot import
  colocated test helpers or test files.
- Route pages delegate React Query operations to hooks and cannot import React Query directly.
- Kebab-case feature and use-case folder naming is checked.
- Dependency-cruiser reports cycles/orphans at the configured warning severity; its summary checker
  blocks error findings and stale legacy exceptions.

Run `bun run check:architecture` to validate the current rules. `bun run metrics` is informational
and writes generated reports; it is not the architecture gate.

Run `bun run report:organization` for review signals about large hooks, inline query keys and public
modules without external consumers. The report resolves named imports, re-exports and dynamic
imports using TypeScript. Namespace and dynamic imports conservatively include all exports. These
signals require review and do not block the architecture check.

## Feature communication and shared session state

For behavior owned by another feature, import a focused module from that feature's `public/` tree.
Keep endpoint contracts in `core/api/` and feature-specific query options and cache helpers in the
owning feature. The frontend does not use a ports/adapters registration pattern: do not add feature
adapter folders, core port registries, or startup registration for ordinary feature APIs.

The session store is in `src/core/stores/useAuthClientStore.ts` because the HTTP client, shared
event handlers, and multiple features consume the same session state. Auth-specific presentation and
flows remain in `features/auth`.

## Adding a feature or route

1. Place behavior in the existing owning feature; create a feature only for a distinct product
   capability.
2. Add a kebab-case use-case folder when the flow has independent ownership.
3. Keep shared code in `internal/` if only flows in that feature use it; use `public/` only when
   there is a real consumer outside the feature.
4. For a route, add the feature page, lazy entry in `app/routes/router.tsx`, matching route test and
   any justified prefetch rule.
5. Add colocated tests and run the checks in `testing.md`. Page tests may sit beside `Page.tsx`.
   Keep hook and component tests and their fixtures in a nearby `tests/` directory. Use the same
   query-client test helpers for hooks that use React Query.

See the [ADR index](../architecture-analysis/adrs/README.md) for historical decisions and their
current status.
