# Requirements

This document distinguishes assessment requirements from implementation decisions. The original assessment PDF in `docs/assessment/` remains authoritative.

## 1. Backend requirements

- Build a RESTful backend using an allowed technology. The chosen implementation is Node.js/TypeScript with Express.
- Connect to a persistent database. The chosen database is PostgreSQL; an in-memory database is not sufficient.
- Users can register and log in.
- Use token-based authentication to protect the specified endpoints.
- Implement the exact endpoint list in `04_API_CONTRACT.md`.

## 2. Event data

Every event must have:
- Unique ID.
- Unique event code.
- Name.
- Venue.
- Category.
- Date and time.
- Ticket price.
- Number of available seats.

## 3. Required event behavior

- Admin can create, update, and delete events.
- Authenticated users can view upcoming events.
- Authenticated users can search by event name, venue, category, date range, and price range.
- Admin can add seats to an event.

## 4. Required booking behavior

- Authenticated users can book one or more tickets.
- Ticket quantity must be a whole number of at least one.
- Requested tickets cannot exceed available seats.
- An event that has already started cannot be booked.
- Invalid booking requests must not change availability.
- A successful booking records the user, event, ticket quantity, total price, booking date/time, and status (`CONFIRMED` or `CANCELLED`).
- Total price is based on the ticket price at the time of booking.
- Only the booking owner can cancel.
- Cancellation is allowed only before the event starts.
- Cancellation marks the booking as cancelled and restores its tickets.
- A booking cannot be cancelled twice.

## 5. Required frontend behavior

- React single-page application using HTML5, CSS3, and Tailwind.
- Registration and login forms.
- Dashboard/homepage displaying upcoming events.
- Search and filtering.
- Booking quantity selection.
- Book button disabled for sold-out or already-started events.
- My Bookings page with cancellation where permitted.
- Admin UI to create, update, and delete events and add seats.
- Visually appealing and responsive experience.

## 6. Required engineering and submission practices

- TDD with a visible Red-Green-Refactor pattern, especially in backend logic.
- Clean, readable, maintainable code and meaningful naming.
- Frequent, descriptive Git commits.
- Add the requested AI co-author trailer to commits where AI tools contributed.
- README must contain the exact heading `My AI Usage` and explain tools, usage, and reflection.
- Preserve complete AI chat histories in root `prompts/` in original export formats where possible. Do not substitute summaries for complete histories.
- Include README setup instructions, screenshots, test report, and a public Git repository link or Git bundle.
- Use a fresh repository for this assessment. The existing project repository was initialized for this assessment; do not reuse an earlier assessment repository.
- Deployment is optional.

## 7. Approved implementation decisions beyond explicit requirements

These are engineering decisions, not additional assessment mandates:
- Modular monolith with Auth, Events, and Bookings modules.
- Prisma and Zod.
- Admin account provisioned through a seed script; public registration always creates `USER`.
- Preserve cancelled bookings as records.
- Restrict event deletion when booking history references the event.
- Use database transactions and row-level locking for booking/cancellation correctness.
- Use UTC consistently.
- Use a consistent JSON error format.
- Use a separate PostgreSQL database for integration tests.

Do not present these decisions as if the assessment explicitly mandated them.
