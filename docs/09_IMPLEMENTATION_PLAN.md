# Implementation Plan

Implement in this order. Do not parallelize unrelated work or begin frontend feature work before the backend contract and core behavior are stable.

## Phase 0 — Repository and documentation readiness

- Read all docs and the assessment PDF.
- Inspect Git status/history and current tree.
- Verify existing project root and folders.
- Confirm `.gitignore` excludes secrets, dependencies, build output, and local databases.
- Do not reinitialize Git.

Completion: repository state understood and no unresolved architecture conflict.

## Phase 1 — Backend foundation and database

- Initialize backend package using the approved Node/Express/TypeScript stack.
- Configure strict TypeScript and scripts.
- Configure environment validation.
- Configure Prisma and PostgreSQL.
- Implement User, Event, Booking schema and initial migration.
- Add idempotent admin seed script using environment-supplied credentials.
- Create app/server separation and central error handling.
- Add health check only if useful for local development; it is not an assessment endpoint.

Completion: app starts, connects to PostgreSQL, migrations and seed run, schema constraints verified.

## Phase 2 — Authentication

- Write tests first.
- Implement registration, password hashing, login, JWT.
- Implement authentication and role authorization middleware.
- Verify public registration cannot create an admin.
- Verify USER and ADMIN access matrix.

Completion: auth integration tests pass against PostgreSQL.

## Phase 3 — Events

- Write tests first.
- Implement admin event creation.
- Implement upcoming event listing.
- Implement search and combined filters.
- Implement admin update with unique event-code handling.
- Implement deletion restriction when booking history exists.
- Implement admin seat addition with atomic increment.

Completion: event endpoint tests and validation tests pass.

## Phase 4 — Booking engine

- Write tests first for all validation and business rules.
- Implement booking using transaction and event-row lock.
- Implement price snapshot and decimal-safe total.
- Implement owner-only cancellation using transaction and deterministic lock order.
- Implement event-start boundary checks using authoritative database time after lock acquisition.
- Add real PostgreSQL concurrency tests.

Completion: no overselling, no double seat restoration, no incorrect historical price, all failure paths leave state consistent.

## Phase 5 — Backend regression and API stabilization

- Run full backend suite.
- Verify endpoint payloads and error codes.
- Review security and authorization.
- Verify migrations from a clean test database.
- Freeze API response contracts before frontend integration.

Completion: backend API is stable and tested.

## Phase 6 — Frontend

- Set up React, TypeScript, Vite, Tailwind, and React Router.
- Build auth context and API service layer.
- Build registration/login.
- Build upcoming events dashboard and search filters.
- Build booking interaction and status feedback.
- Build My Bookings and cancellation.
- Build admin event management and seat addition.
- Implement loading, empty, error, and success states.
- Ensure responsive design and required disabled booking behavior.

Completion: all required user/admin flows work against the backend.

## Phase 7 — Integration and polish

- Run backend and frontend locally.
- Manually exercise complete user journey.
- Test admin journey.
- Verify boundary and failure behavior.
- Fix defects before adding visual polish.
- Capture final screenshots under `screenshots/`.

Completion: core flows are demonstrably functional.

## Phase 8 — Submission

- Complete README setup instructions.
- Add architecture summary and API usage.
- Add exact `My AI Usage` section.
- Preserve complete AI chat histories in root `prompts/`.
- Generate test report from actual test output.
- Review Git history and AI co-author trailers.
- Verify repository is fresh for this assessment.
- Prepare public GitHub link or Git bundle.
- Deployment is optional and only attempted if core deliverables are complete.

## Priority rule

If time becomes constrained, prioritize in this order:
1. Correct backend behavior and database integrity.
2. Required frontend workflows.
3. Tests and README/submission requirements.
4. Visual polish.
5. Optional deployment.

Never sacrifice booking correctness or assessment deliverables for optional infrastructure.
