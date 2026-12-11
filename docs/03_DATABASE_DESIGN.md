# Database Design

Use PostgreSQL with Prisma. The initial domain model contains three primary tables: `User`, `Event`, and `Booking`.

## 1. User

Suggested fields:
- `id`: UUID primary key.
- `name`: required string.
- `email`: required unique string; normalize consistently (trim and lowercase) before storage/lookup.
- `passwordHash`: required string; never store plaintext passwords.
- `role`: enum `USER` or `ADMIN`, default `USER`.
- `createdAt`: timestamp.

Relationship: one user has many bookings.

Public registration must always assign `USER`. Ignore/reject any client-supplied role field; never allow public role escalation. Admin users are provisioned through an idempotent seed script using credentials supplied through environment variables. Do not commit real admin credentials.

## 2. Event

Suggested fields:
- `id`: UUID primary key.
- `eventCode`: required unique string.
- `name`: required string.
- `venue`: required string.
- `category`: required string, not a hardcoded enum.
- `startTime`: required timestamp stored consistently in UTC.
- `ticketPrice`: PostgreSQL decimal, not floating-point.
- `availableSeats`: integer, non-negative.
- `createdAt`, `updatedAt`: timestamps.

Relationship: one event has many bookings.

Use a database unique constraint for `eventCode`. Application-level pre-checks may improve the error message but are not a substitute for the unique constraint because concurrent requests can race.

## 3. Booking

Suggested fields:
- `id`: UUID primary key.
- `userId`: required foreign key to User.
- `eventId`: required foreign key to Event.
- `tickets`: positive integer.
- `unitPriceAtBooking`: decimal snapshot of ticket price at booking time.
- `totalPrice`: decimal snapshot of the full booking amount.
- `status`: enum `CONFIRMED` or `CANCELLED`.
- `createdAt`: booking timestamp.
- `cancelledAt`: nullable timestamp.

Relationships:
- Many bookings belong to one user.
- Many bookings belong to one event.

Preserve cancelled bookings. Cancellation is a status transition, not a physical deletion.

## 4. Money

Use Prisma `Decimal` / PostgreSQL `DECIMAL`, never JavaScript floating-point arithmetic for monetary totals. Calculate total from the price snapshot and ticket count using decimal-safe arithmetic. Return money as a string in JSON to avoid precision loss in JavaScript clients.

The assessment does not specify a currency. Do not imply a currency symbol or currency conversion. Display a consistent neutral price format unless a currency is explicitly configured.

## 5. Constraints and indexes

Enforce at database level where practical:
- Unique user email.
- Unique event code.
- Non-negative event availability.
- Positive booking ticket count.
- Foreign keys from Booking to User and Event.
- Valid role and booking status values.

Add indexes useful for the actual queries:
- Event start time.
- Event category and/or venue if justified by query patterns.
- Booking user ID and creation time.
- Booking event ID.

Do not add speculative indexes without a query need.

## 6. Event deletion and history

Use restrictive foreign-key behavior for bookings referencing an event. If any booking record exists—including a cancelled booking—event deletion should fail with a clear `409 Conflict`. Do not cascade-delete booking history.

## 7. Event updates

The general event update endpoint must not change `availableSeats`; seat increases use the dedicated add-seats endpoint. Event creation accepts the initial available-seat count. Keep these operations distinct so the seat inventory cannot be accidentally overwritten by an ordinary event edit.

## 8. Migrations and seed

- Use Prisma migrations committed to Git.
- Do not rely on `prisma db push` as the normal shared development workflow.
- Provide an idempotent seed script for the admin account.
- Read seed credentials from environment variables.
- Never print passwords or secrets in logs.
- Test against PostgreSQL, not only SQLite or an in-memory substitute.
