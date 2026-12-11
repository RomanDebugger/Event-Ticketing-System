# Business Rules and Transactional Invariants

This document is authoritative for application behavior. The backend must enforce these rules even when the frontend already validates or disables controls.

## 1. Event rules

- Event code is unique.
- Event start time is stored and compared consistently in UTC.
- Upcoming means `startTime > current authoritative time`.
- An event whose start time is at or before the current time cannot be booked or cancelled.
- Available seats cannot be negative.
- Initial seat count on event creation must be a non-negative integer.
- Adding seats requires a positive integer.
- General event updates must not overwrite available seats.

## 2. Booking input rules

- `tickets` must be an integer.
- `tickets >= 1`.
- Requested quantity must not exceed current availability.
- Event must exist.
- Event must not have started.
- User must be authenticated.
- Any rejected booking must leave both event availability and booking records unchanged.

## 3. Booking invariants

For every successful booking:
- A booking row is created.
- It references the authenticated user and event.
- Ticket quantity is stored.
- Unit price at booking time is snapshotted.
- Total price is computed using decimal-safe arithmetic.
- Status begins as `CONFIRMED`.
- Booking timestamp is stored.
- Event availability decreases by exactly the booked quantity.

All writes must commit together or roll back together.

## 4. Concurrency-safe booking

A read-check-write sequence without locking is unsafe. Two requests could both read the same availability and oversell.

Use a PostgreSQL transaction and lock the target event row:

1. Start a Prisma interactive transaction.
2. Acquire a row-level lock on the event using parameterized raw SQL equivalent to `SELECT ... FROM "Event" WHERE "id" = ... FOR UPDATE`.
3. If no row is returned, report event not found.
4. Read the current event state using the transaction client after acquiring the lock.
5. Obtain authoritative current time from PostgreSQL using `clock_timestamp()` after the lock has been acquired. Do not rely on a transaction-start timestamp for a boundary check after waiting on a lock.
6. Reject if `startTime <= current database time`.
7. Reject if available seats are fewer than requested.
8. Snapshot current ticket price.
9. Decrement available seats.
10. Create the confirmed booking with the price snapshot and total.
11. Commit.

If any step fails, roll back. Never create the booking outside this transaction or decrement seats in a separate transaction.

Use PostgreSQL's normal `READ COMMITTED` behavior for this locking pattern unless a tested reason requires otherwise. Keep the lock query parameterized. Do not interpolate user-controlled SQL.

## 5. Cancellation invariants

Cancellation must:
- Be requested by the booking owner.
- Apply only to a `CONFIRMED` booking.
- Occur before the associated event starts.
- Change status to `CANCELLED`.
- Set `cancelledAt`.
- Restore exactly the booking's ticket quantity.
- Never restore seats twice.

Perform the status transition and seat restoration in one transaction.

Recommended lock order:
1. Lock the booking row.
2. Read booking and verify owner/status.
3. Lock the associated event row.
4. Obtain authoritative database time after locks.
5. Reject if the event has started.
6. Update booking status and cancellation timestamp.
7. Increment event available seats by booking ticket quantity.
8. Commit.

The booking lock serializes attempts to cancel the same booking. The event lock serializes inventory changes with other operations.

## 6. Seat additions

Admin-only seat addition must validate a positive integer and increment inventory atomically. A database atomic increment is appropriate; do not read a value into application memory and later overwrite it with a computed value.

## 7. Price snapshot

If the event price changes after a booking, the existing booking's `unitPriceAtBooking` and `totalPrice` remain unchanged. Never derive historical booking totals from the event's current price.

## 8. Event deletion

Do not delete an event if any booking row references it, including cancelled bookings. Enforce this through a restrictive foreign key and return a clear conflict response.

## 9. Time handling

- Accept ISO-8601 timestamps with an explicit timezone offset.
- Store timestamps as PostgreSQL timestamps through Prisma consistently in UTC.
- Compare event start against authoritative server/database time, not the browser's clock.
- Frontend display may use the user's local timezone, but must not change stored instants.
- Boundary: at exactly the event start time, booking and cancellation are no longer permitted.

## 10. Concurrency tests

At minimum test:
- Two concurrent bookings competing for the final seats: no overselling.
- A request for more seats than available: no availability change and no booking.
- Two concurrent cancellation attempts for one booking: exactly one succeeds and seats are restored once.
- Concurrent seat additions and bookings do not lose inventory updates.
- Booking and cancellation at/around event start obey the boundary rule.
