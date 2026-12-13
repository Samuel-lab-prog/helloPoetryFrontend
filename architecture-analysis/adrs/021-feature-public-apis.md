# ADR-021: Feature Public APIs Without Ports and Adapters

## Status

Accepted at 2026-12-13

## Context

The frontend had several global port registries, feature-owned adapter folders, and startup
registration solely to call another feature's API or query/cache helpers. The dependency checks
already allow a feature to consume another feature's `public/` modules, so this additional layer
duplicated that contract and made startup order a runtime requirement.

## Decision

- Feature-owned API calls, query options, and cache-key helpers live in the owning feature's
  `public/` tree when another feature needs them.
- Consumers import those focused public modules directly; no frontend `core/ports/`, feature
  `adapters/`, mutable port registries, or bootstrap registration are used for these calls.
- Shared session state stays in core because the HTTP client, event handlers, and multiple features
  consume it directly. Auth-specific flows and presentation remain in the auth feature.
- App bootstrap registers the global event listeners and then renders the application.

## Consequences

- There is no adapter registration order for feature API/query/cache helpers.
- Cross-feature imports remain constrained to `public/` by dependency-cruiser.
- The old ports/adapters guide remains in the archived architecture-analysis folder as historical
  material and is not current guidance.
