# Architectural Decision Record

This file records approved decisions. Revisit a decision only when implementation evidence exposes a real issue; do not reopen it merely to explore alternatives.

| ID | Decision | Status | Rationale |
|---|---|---|---|
| ADR-001 | Modular monolith | Accepted | One deployable backend is appropriate for a small, tightly related domain. |
| ADR-002 | React + TypeScript + Vite + Tailwind | Accepted | Approved frontend stack; React and Tailwind are assessment requirements. |
| ADR-003 | Node.js + Express + TypeScript | Accepted | Familiar, assessment-permitted backend stack. |
| ADR-004 | PostgreSQL + Prisma | Accepted | Persistent relational storage and manageable schema/migrations. |
| ADR-005 | Zod request validation | Accepted | Explicit validation at API boundary. |
| ADR-006 | JWT bearer authentication | Accepted | Meets token-based authentication requirement. |
| ADR-007 | Public registration always creates USER | Accepted | Prevents client-controlled privilege escalation. |
| ADR-008 | Admin provisioned through seed script | Accepted | No public admin self-registration or role selection. |
| ADR-009 | Three primary models: User, Event, Booking | Accepted | Smallest domain model supporting requirements and history. |
| ADR-010 | Preserve cancelled bookings | Accepted | Maintains booking history and status. |
| ADR-011 | Restrict event deletion if booking history exists | Accepted | Prevents loss of historical booking records. |
| ADR-012 | Transaction + PostgreSQL row lock for booking | Accepted | Prevents overselling under concurrent requests. |
| ADR-013 | Transaction + booking/event row locks for cancellation | Accepted | Prevents duplicate cancellation and double seat restoration. |
| ADR-014 | Snapshot booking unit price and total | Accepted | Historical totals remain correct after event price changes. |
| ADR-015 | Decimal-safe money handling | Accepted | Avoids floating-point monetary errors. |
| ADR-016 | UTC storage and database-authoritative time checks | Accepted | Consistent event boundary behavior. |
| ADR-017 | React Context for auth; local state for pages | Accepted | Avoids unnecessary global state library. |
| ADR-018 | Docker Compose deferred | Deferred | Not required to begin implementation. |
| ADR-019 | Playwright deferred | Deferred | Not required for initial delivery. |
| ADR-020 | No Redis, microservices, generic repository, or DI framework | Rejected | Adds complexity without solving a current requirement. |
| ADR-021 | UTC calendar date and ISO-8601 range filtering in event search | Accepted | `startDate`/`endDate` accept full ISO-8601 timestamps (inclusive) and `YYYY-MM-DD` UTC calendar dates (inclusive `endDate` uses next-day `00:00:00.000Z` as exclusive upper bound). |

## Clarifications

- The assessment requires token-based authentication, not JWT specifically; JWT is our selected implementation.
- The assessment requires a persistent database, not PostgreSQL specifically; PostgreSQL is our selected implementation.
- Row locking, seed-based admin provisioning, price snapshots, and restrictive event deletion are engineering decisions adopted to satisfy correctness and preserve history.
- Docker Compose and Playwright may be reconsidered only if a concrete implementation need appears and the project owner approves.
