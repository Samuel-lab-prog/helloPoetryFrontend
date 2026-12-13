# Frontend architecture tooling

This directory contains the structure/dependency checks, tests, metrics and historical ADR records.
It is not the onboarding source of truth.

- Current architecture and folder/import rules:
  [`frontend/docs/architecture.md`](../docs/architecture.md).
- Current flows: [`frontend/docs/flows.md`](../docs/flows.md).
- Current test/check scope: [`frontend/docs/testing.md`](../docs/testing.md).
- Decision history and statuses: [`adrs/README.md`](adrs/README.md).
- Older guides retained with historical banners: [`docs/README.md`](docs/README.md).

Run `bun run check:architecture` for the current local architecture gate. `bun run metrics` writes
reports and is informational. The exact analyzer behavior and current exception handling are
described in `src/checks/` and `.dependency-cruiser.cjs`.
