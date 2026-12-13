# REST API Contract

Base path: `/api`

All protected endpoints require:

```http
Authorization: Bearer <JWT>
```

JSON request and response bodies use `application/json`.

## 1. Required endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register normal user |
| POST | `/auth/login` | Public | Authenticate and issue token |
| POST | `/events` | Admin | Create event |
| GET | `/events` | Authenticated | List upcoming events |
| GET | `/events/search` | Authenticated | Search upcoming events |
| PUT | `/events/:id` | Admin | Update event details |
| DELETE | `/events/:id` | Admin | Delete event if no booking history |
| POST | `/events/:id/book` | Authenticated | Book tickets |
| POST | `/events/:id/add-seats` | Admin | Increase available seats |
| GET | `/bookings/me` | Authenticated | List current user's bookings |
| POST | `/bookings/:id/cancel` | Authenticated owner | Cancel own booking |

Do not add extra endpoints unless implementation reveals a concrete need and the project owner approves it.

## 2. Registration

`POST /auth/register`

Request:
```json
{
  "name": "Example User",
  "email": "user@example.com",
  "password": "a-strong-password"
}
```

Create a `USER` role regardless of any supplied role property. Prefer rejecting unexpected role input rather than silently trusting it.

Return `201 Created` with `{ "user": { "id", "name", "email", "role", "createdAt" } }`. Never return `passwordHash`. Rejects unexpected properties such as `role` with `400 VALIDATION_ERROR`, and duplicate emails with `409 EMAIL_ALREADY_EXISTS`.

## 3. Login

`POST /auth/login`

Request:
```json
{
  "email": "user@example.com",
  "password": "a-strong-password"
}
```

Return `200 OK` with `{ "token": "<jwt>", "user": { "id", "name", "email", "role", "createdAt" } }`. Rejects invalid credentials with identical `401 INVALID_CREDENTIALS` responses without revealing whether a particular email exists.

## 4. Event creation

`POST /events` — Admin only.

Suggested request:
```json
{
  "eventCode": "EVT-001",
  "name": "Technology Conference",
  "venue": "Convention Centre",
  "category": "conference",
  "startTime": "2027-01-15T10:00:00Z",
  "ticketPrice": "499.00",
  "availableSeats": 200
}
```

Return `201 Created` with `{ "event": Event }` (`ticketPrice` serialized as a 2-decimal string). Duplicate `eventCode` (normalized uppercase) returns `409 DUPLICATE_EVENT_CODE`.

## 5. Event listing and search

`GET /events`

Return `200 OK` with `{ "events": Event[] }` containing upcoming events only (`startTime` later than PostgreSQL `clock_timestamp()`), sorted by `startTime` ascending.

`GET /events/search`

Supported optional query parameters:
- `name`
- `venue`
- `category`
- `startDate`
- `endDate`
- `minPrice`
- `maxPrice`

Combine supplied filters using AND semantics. Text matching should be case-insensitive substring matching. `startDate` and `endDate` support both full ISO-8601 timestamps (with explicit timezone/UTC `Z`) and date-only `YYYY-MM-DD` values, and `startDate` must not be after `endDate`. Date-only values are interpreted as UTC calendar dates: `startDate` maps to `YYYY-MM-DDT00:00:00.000Z` (inclusive `>=`), and an inclusive `endDate` uses the next UTC day's midnight (`< (endDate + 1 day)T00:00:00.000Z`) as an exclusive upper bound. Full ISO-8601 timestamps use inclusive boundaries (`>= startDate` and `<= endDate`). `minPrice` must not exceed `maxPrice`.

Search results remain limited to upcoming events and return `200 OK` with `{ "events": Event[] }`, sorted by `startTime` ascending. No pagination is required initially; add it only if actual result size or performance requires it.

## 6. Event update

`PUT /events/:id` — Admin only.

Allow partial or full updates to `eventCode`, `name`, `venue`, `category`, `startTime`, and `ticketPrice` (`PUT` returns `200 OK` with `{ "event": Event }`). Rejects `availableSeats` with `400 VALIDATION_ERROR`; use `/add-seats` for inventory increases. Rejects duplicate `eventCode` with `409 DUPLICATE_EVENT_CODE` and unknown event IDs with `404 EVENT_NOT_FOUND`.

## 7. Event deletion

`DELETE /events/:id` — Admin only.

- Return `204 No Content` when deletion succeeds.
- Return `404 Not Found` when event does not exist.
- Return `409 Conflict` when any booking history references the event.
- Do not delete booking records.

## 8. Booking

`POST /events/:id/book` — Authenticated.

Request:
```json
{
  "tickets": 2
}
```

Return `201 Created` with `{ "booking": Booking }` containing `id`, `userId`, `eventId`, `tickets`, `unitPriceAtBooking`, `totalPrice`, `status`, `createdAt`, `cancelledAt`, and nested `event`. Rejects unknown events with `404 EVENT_NOT_FOUND`, started events with `409 EVENT_ALREADY_STARTED`, and insufficient seats with `409 INSUFFICIENT_SEATS`.

The service must execute the operation transactionally as defined in `05_BUSINESS_RULES.md`.

## 9. Add seats

`POST /events/:id/add-seats` — Admin only.

Request:
```json
{
  "seats": 50
}
```

`seats` must be a positive integer. Returns `200 OK` with `{ "event": Event }`.

## 10. My bookings

`GET /bookings/me` — Authenticated.

Return `200 OK` with `{ "bookings": Booking[] }` containing only the authenticated user's bookings, including nested `event` summary and booking price snapshot (`unitPriceAtBooking`, `totalPrice`), both `CONFIRMED` and `CANCELLED` records, sorted newest booking first.

## 11. Cancellation

`POST /bookings/:id/cancel` — Authenticated owner only.

Return `200 OK` with `{ "booking": Booking }` for the updated cancelled booking. Reject:
- Unknown booking (`404 BOOKING_NOT_FOUND`).
- Booking owned by another user (`403 FORBIDDEN`).
- Already-cancelled booking (`409 BOOKING_ALREADY_CANCELLED`).
- Event that has already started (`409 EVENT_ALREADY_STARTED`).

## 12. Error response shape

Use one consistent JSON shape, for example:

```json
{
  "error": {
    "code": "INSUFFICIENT_SEATS",
    "message": "Not enough seats are available for this booking."
  }
}
```

Use stable machine-readable codes and clear human-readable messages. Do not leak stack traces, SQL details, JWT secrets, password hashes, or environment values.

## 13. HTTP status conventions

- `200`: successful read/update/action.
- `201`: resource created.
- `204`: successful deletion with no response body.
- `400`: malformed or invalid input.
- `401`: missing/invalid/expired authentication.
- `403`: authenticated user lacks permission.
- `404`: resource does not exist.
- `409`: state conflict, duplicate event code, insufficient seats, event already started, already-cancelled booking, or deletion blocked by booking history.
- `500`: unexpected server error.

Use the same status/code behavior consistently across endpoints.
