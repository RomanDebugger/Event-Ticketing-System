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

Return `201 Created` with safe user fields only. Never return `passwordHash`.

## 3. Login

`POST /auth/login`

Request:
```json
{
  "email": "user@example.com",
  "password": "a-strong-password"
}
```

Return `200 OK` with a signed JWT and safe user details. Do not reveal whether a particular email exists in authentication failure messages.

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

Return `201 Created` with the created event. Duplicate event codes must produce a clear conflict response.

## 5. Event listing and search

`GET /events`

Return upcoming events only (`startTime` later than the authoritative current time).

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

Search results remain limited to upcoming events. Sort results by `startTime` ascending. No pagination is required initially; add it only if actual result size or performance requires it.

## 6. Event update

`PUT /events/:id` — Admin only.

Allow updates to event details such as event code, name, venue, category, start time, and ticket price. Do not allow this endpoint to overwrite `availableSeats`; use `/add-seats` for inventory increases.

Reject duplicate event codes. Validate the event exists.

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

Return `201 Created` with booking details, including booking ID, event ID, ticket count, unit-price snapshot, total price, status, and booking timestamp.

The service must execute the operation transactionally as defined in `05_BUSINESS_RULES.md`.

## 9. Add seats

`POST /events/:id/add-seats` — Admin only.

Request:
```json
{
  "seats": 50
}
```

`seats` must be a positive integer. Return the updated event availability.

## 10. My bookings

`GET /bookings/me` — Authenticated.

Return only the authenticated user's bookings. Include event summary and booking price snapshot. Include both confirmed and cancelled records so users can see booking history. Sort newest booking first.

## 11. Cancellation

`POST /bookings/:id/cancel` — Authenticated owner only.

Return the updated cancelled booking. Reject:
- Unknown booking.
- Booking owned by another user.
- Already-cancelled booking.
- Event that has already started.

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
