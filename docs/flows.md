# Frontend and API flows

The frontend and backend are separate repositories. This document connects their current
implementations; routes/contracts remain defined by backend routers and frontend API modules.

## Session, CSRF and API requests

1. `src/core/utils/create-http-request/createHttpRequest.ts` builds URLs from `VITE_API_URL`, sends
   `credentials: 'include'`, and attaches JSON when there is a request body.
2. For POST/PUT/PATCH/DELETE, it reads the browser-readable `csrf_token` cookie and sends
   `x-csrf-token` when available. The backend additionally checks request origin and cookie/header
   equality when CSRF is enabled.
3. Login (`POST /auth/login`) returns the client identity and sets access, refresh and CSRF cookies.
   Access/refresh are HttpOnly; frontend state stores the non-secret client identity, not the cookie
   token.
4. On an eligible 401 (and a specific validation-shaped expired-session response), the client shares
   one in-flight `POST /auth/refresh` in the current tab and takes the browser Web Lock
   `hello-poetry-auth-refresh` across tabs before sending it. Browser cookies update after the lock
   holder receives the rotated token, so the next tab's refresh uses the current HttpOnly cookie.
   The original request is retried once. Login, refresh and logout are excluded from refresh
   recursion. Browsers without Web Locks still share refreshes within each tab; the backend's atomic
   rotation prevents replay, but simultaneous refreshes across tabs can cause the losing tab to
   clear its local auth state after its refresh is rejected.
5. Failed refresh clears the auth client for the current user and publishes `userLoggedOut`; the
   shared session state and cache scope are read directly from the core session store. Logout calls
   `POST /auth/logout`, which revokes that device's persistent backend session, expires cookies and
   clears client-side auth state. The backend checks session activity for each authenticated
   request, so a copied access token is rejected after logout. Sessions on other devices remain
   active.

Backend details: `backend/src/generic-subdomains/authentication/adapters/auth-router.ts`,
`auth-plugin.ts`, and `backend/src/generic-subdomains/utils/security/csrfPlugin.ts`. The backend
logout revokes the session UUID carried by its access/refresh JWT and expires browser cookies.

## Create and persist a poem

1. The create flow is in `src/features/poems/use-cases/create-poem/`. React Hook Form/Zod validates
   client input; the feature API mutation sends the poem without its local audio file.
2. Backend `POST /api/v1/poems` authenticates the cookie, validates the body, and calls
   `createPoemFactory`.
3. The backend use-case checks author/account and recipient rules, defaults status to draft, applies
   moderation status for published content, generates a slug and invokes the command repository.
4. The Prisma repository maps the command to `Poem` and returns an application projection. The route
   responds with the created poem.
5. If audio is selected, obtaining a signed upload URL, uploading the file and associating the audio
   URL are separate operations. A later upload failure does not undo poem creation; the frontend
   retains the poem and reports the partial outcome.

Backend references: `domains/poems-management/adapters/CommandsRouter.ts`,
`use-cases/commands/create-poem/execute.ts`, `infra/commands-repository/repository.ts`, and Prisma
schema. Frontend behavior: `features/poems/use-cases/create-poem/hooks/useCreatePoemForm.ts` and
feature API modules under `core/api/poems/`.

## Editing and deleting poems

The frontend intentionally does not allow an author to edit an approved published poem from the poem
management panel. That panel allows editing drafts and published poems rejected by moderation; the
restriction is enforced by `features/poems/use-cases/manage-poem/components/UpdatePoemForm.tsx`.
Deleting an author's poem is a separate management action and is not an edit path. Do not describe
editing approved poems as a supported v1.0 journey.

## Persistence and notifications

Writes use command use-cases and Prisma repositories; reads use queries and explicit projections.
Schema/migrations are maintained by the backend in `src/generic-subdomains/persistance/prisma/`.
Frontend React Query owns remote cache; feature hooks define query/mutation behavior and
invalidation.

The backend notification listeners are registered when `backend/src/Index.ts` imports
`domains/notifications/EventListeners.ts`. Domain events are in-process and listeners persist
notification records through notification services. Current backend handlers include likes,
comments/replies, friendships/requests, dedications, mentions and moderation outcomes. The v1.0
frontend does not provide a user-facing mention authoring control; mention notification coverage
uses the existing API contract and does not imply that mentions are available as a UI feature.
Delivery is not backed by a durable queue in the inspected implementation; retries after process
failure are not promised. The create form's `poemCreated` event is a frontend UI event and should
not be confused with a backend notification.
