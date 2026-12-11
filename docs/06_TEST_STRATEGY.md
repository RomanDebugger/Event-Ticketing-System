# Test Strategy

## 1. Principles

- Follow Red-Green-Refactor.
- Write a failing test before implementing each business behavior.
- Prefer tests of observable behavior over tests coupled to internal implementation.
- Use a real PostgreSQL test database for database integration and concurrency tests.
- Do not claim coverage or passing status without running the relevant command.

## 2. Tooling

- Vitest: test runner and assertions.
- Supertest: HTTP-level integration tests against the Express app.
- React Testing Library: frontend component and interaction tests.
- PostgreSQL: integration-test database, separate from development data.

Playwright is deferred. Docker Compose is deferred.

## 3. Backend test layers

### Unit tests
Test pure validation/business helpers where useful. Do not mock away the core database behavior in tests intended to prove transactions or concurrency.

### Integration tests
Exercise routes, middleware, services, Prisma, and PostgreSQL together for:
- Registration and login.
- JWT authentication.
- Role-based authorization.
- Event creation, uniqueness, update, deletion restrictions.
- Event listing and filters.
- Booking validation and persistence.
- Cancellation ownership and state.
- Seat restoration and price snapshots.

### Concurrency tests
Use independent concurrent requests/transactions against PostgreSQL. Assert final database state, not only response codes.

## 4. Minimum test matrix

### Auth
- Valid registration succeeds.
- Duplicate email rejected.
- Password is hashed and never returned.
- Client cannot create an admin by supplying a role.
- Valid login returns a token.
- Invalid credentials rejected.
- Missing, invalid, and expired token rejected.
- USER cannot call admin endpoints.
- ADMIN can call admin endpoints.

### Events
- Admin can create event.
- Duplicate event code rejected on create and update.
- User can list upcoming events.
- Past/started events excluded from upcoming listing.
- Search supports each requested field and combined filters.
- Invalid date/price ranges rejected.
- User cannot create/update/delete/add seats.
- Event update cannot overwrite seat inventory.
- Event deletion blocked when booking history exists.
- Seat addition requires a positive integer and updates availability.

### Booking
- User can book available tickets.
- Zero, negative, fractional, missing, or non-numeric ticket counts rejected.
- Quantity greater than availability rejected.
- Event not found rejected.
- Started event rejected.
- Rejected booking leaves availability unchanged.
- Successful booking creates correct user/event/ticket/time/status fields.
- Total uses price at booking time.
- Changing event price does not change existing booking totals.
- Concurrent bookings cannot oversell.

### Cancellation
- Owner can cancel before event starts.
- Non-owner cannot cancel.
- Already-cancelled booking cannot be cancelled again.
- Started event cannot be cancelled.
- Cancellation restores seats exactly once.
- Concurrent cancellation restores seats once.
- Cancellation preserves booking history and sets timestamp/status.

### Frontend
- Registration/login forms submit and show errors.
- Authenticated navigation works.
- Upcoming event cards render.
- Search filters update results.
- Sold-out/started event booking control is disabled.
- Booking success/failure feedback is visible.
- My Bookings shows confirmed and cancelled bookings.
- Cancellation controls appear only when appropriate.
- Admin UI is role-aware and calls protected endpoints.

## 5. TDD and commit sequence

For each coherent feature:
1. Add a focused test.
2. Run it and capture the failing result.
3. Implement minimum code.
4. Run focused test.
5. Run related regression tests.
6. Refactor.
7. Run the broader suite.
8. Commit with a descriptive message and required AI co-author trailer if AI contributed.

Do not manufacture a Red-Green history after implementation. Keep real commits as work progresses.

## 6. Test commands

Document actual commands in the README after package scripts are finalized. Typical scripts may include:
- `npm test`
- `npm run test:watch`
- `npm run test:coverage`
- `npm run test:integration`

Do not invent test report numbers. Generate the final report from actual test output.
