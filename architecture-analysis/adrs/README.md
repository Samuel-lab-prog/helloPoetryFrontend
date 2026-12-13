# Frontend architecture decisions

The dated `Accepted` fields inside individual ADRs preserve their original record. The status table
below describes how each record relates to the **current** implementation. For current behavior,
`frontend/docs/architecture.md` and `architecture-analysis/src/checks/` are authoritative. Local
validation commands are in `frontend/docs/testing.md`.

## Decision status

| ADR                                                               | Current status                         | Meaning for this checkout                                                                                                              |
| ----------------------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [001 Feature-based structure](001-feature-structure.md)           | Partly current                         | Feature ownership remains; current folder layout is defined in `docs/architecture.md`, not the old examples.                           |
| [002 Fan-out limits](002-fanout-limits.md)                        | Accepted, metric signal                | Metrics are informational; CI enforcement is not verified.                                                                             |
| [003 Entry point exclusion](003-entry-points.md)                  | Accepted/current                       | `main.tsx` delegates to app composition; rules are locally checked.                                                                    |
| [004 Change amplification](004-change-amplification.md)           | Accepted, metric intent                | CI tracking is not verified in this checkout.                                                                                          |
| [005 Feature isolation](005-feature-isolation.md)                 | Historical/superseded                  | Current policy permits imports from another feature's `public/`; private imports remain blocked.                                       |
| [006 Hook tests](006-usecase-hooks-tests.md)                      | Accepted guidance                      | Nontrivial hook behavior should be tested; not every hook is mechanically required to have a test.                                     |
| [007 Feature tests](007-feature-tests.md)                         | Accepted guidance                      | User-visible flows should be covered; command scope is in `docs/testing.md`.                                                           |
| [008 Feature size](008-feature-size.md)                           | Accepted, metric signal                | Metrics do not imply an automatic split or CI block.                                                                                   |
| [009 Distance from entry points](009-entry-distance.md)           | Accepted, metric intent                | No CI enforcement is confirmed.                                                                                                        |
| [010 No cross-feature calls](010-no-cross-feature-calls.md)       | Historical/superseded                  | Replaced by current public-contract rule: public imports allowed, private implementation imports blocked.                              |
| [011 Valid namespaces](011-no-invalid-namespace.md)               | Accepted/current                       | Current import constraints are checked locally.                                                                                        |
| [012 Source root entry points](012-only-entrypoints-at-root.md)   | Accepted/current                       | Allowed root entries and directories are defined by the structure checker.                                                             |
| [013 Directional dependencies](013-directional-deps.md)           | Historical/superseded                  | Current directions are defined in `docs/architecture.md`: app composes; features depend on core; core does not depend on app/features. |
| [014 Mandatory feature folders](014-mandatory-feature-folders.md) | Historical/superseded                  | Current allowed feature-root directories are `internal/`, `public/`, and `use-cases/`; feature adapter folders are not used.           |
| [015 Circular dependencies](015-circular-deps.md)                 | Accepted/current with warning severity | Dependency-cruiser reports cycles at configured warning severity; the current summary gate blocks error findings.                      |
| [016 Linting](016-linting.md)                                     | Accepted locally; CI unverified        | ESLint script exists. No workflow definition was found here.                                                                           |
| [017 Formatting](017-formatting.md)                               | Accepted locally; CI unverified        | Prettier check exists. No workflow definition was found here.                                                                          |
| [018 Reproducible build](018-build.md)                            | Accepted intent                        | Vite build and lockfile exist; reproducibility/CI gate not verified.                                                                   |
| [019 CI gatekeeper](019-ci-as-gatekeeper.md)                      | Policy; CI unverified                  | Remote CI and branch protection cannot be established from these files.                                                                |
| [020 Architecture metrics](020-arch-metrics.md)                   | Accepted, informational                | `src/metrics/` is not the architecture gate.                                                                                           |
| [021 Feature public APIs](021-feature-public-apis.md)             | Accepted/current                       | Cross-feature behavior uses focused `public/` modules; the frontend has no ports/adapters registration pattern.                        |

`Accepted` in an old ADR is historical decision status, not proof of current enforcement. Superseded
entries remain in place to preserve decision history; do not follow them as current implementation
rules.

## Updating ADRs

Do not silently rewrite history. A changed decision should be marked superseded with a link/date or
receive a new ADR. Update `docs/architecture.md` and the structural/dependency checks when current
policy changes. Label unapproved ideas `Proposed`.
