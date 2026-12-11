# Engineering Guidelines

## 1. TypeScript

- Enable strict TypeScript settings.
- Avoid `any`; use `unknown` and narrow where appropriate.
- Keep API request/response types explicit.
- Do not duplicate domain rules in multiple places unnecessarily.

## 2. Validation

Use Zod schemas for request body, route parameters, and query parameters. Validate at the API boundary. Database constraints remain necessary for invariants and concurrent writes.

Reject malformed inputs with clear `400` responses. Do not trust frontend validation.

## 3. Error handling

- Use a central Express error handler.
- Use consistent application error codes and response shape from `04_API_CONTRACT.md`.
- Do not leak stack traces, SQL errors, secrets, or password hashes to clients.
- Log unexpected server errors sufficiently for local debugging.
- Avoid empty catch blocks and swallowed errors.

## 4. Security basics

- Hash passwords using bcrypt with a reasonable work factor.
- Never store plaintext passwords.
- Keep JWT secret in environment configuration.
- Set a finite JWT expiry.
- Verify JWT signature and expiry on protected routes.
- Never trust client-provided user IDs or roles for authorization.
- Derive user identity from the verified token.
- Do not return password hashes.
- Configure CORS for the actual frontend origin during development.
- Use safe error messages for authentication failures.
- Keep secrets and `.env` out of Git.

For this assessment prototype, the frontend may retain the bearer token in its authentication context with persistence chosen deliberately. If localStorage is used for reload persistence, document that it is a prototype trade-off because JavaScript-accessible storage is exposed if an XSS vulnerability occurs. Do not claim this is equivalent to an HttpOnly cookie.

## 5. Database

- Commit Prisma schema and migrations.
- Use transactions for multi-write business operations.
- Use row locking for booking and cancellation as specified.
- Use Decimal for monetary values.
- Use atomic increments for seat additions.
- Never run destructive database commands against production or user data.
- Use separate development and test database URLs.

## 6. Date/time and money

- Store and compare event timestamps as UTC instants.
- Require timezone-aware input.
- Use database/server time for booking and cancellation boundaries.
- Use Decimal-safe money arithmetic.
- Serialize money as strings in API responses.

## 7. Code quality

- Keep controllers thin.
- Keep business logic in services.
- Avoid premature abstraction.
- Use descriptive names.
- Add comments for non-obvious decisions, especially row locking and transaction boundaries—not comments that merely restate code.
- Keep dependencies minimal.
- Do not add infrastructure without an approved reason.

## 8. Frontend

- Keep API calls in a service layer.
- Use React Context for auth only.
- Use local state for page-level UI state.
- Handle loading, empty, success, and error states.
- Frontend authorization is for navigation/UX only; backend authorization is mandatory.
- Keep forms accessible with labels and clear validation messages.
- Make the UI responsive and visually coherent without sacrificing core functionality.

## 9. Git

- Preserve the existing repository and initial commit.
- Commit frequently in small, coherent increments.
- Use descriptive conventional-style messages where practical.
- For every commit where AI contributed to code/tests/debugging, add the assessment-required `Co-authored-by:` trailer at the end of the commit message, separated as specified in the assessment.
- Do not rewrite history to fabricate TDD.
