# Architecture

## 1. System shape

The application consists of:
- React SPA.
- Express REST API.
- PostgreSQL database accessed through Prisma.

The backend is a modular monolith: one deployable backend process with feature-oriented internal modules. Do not split it into microservices.

## 2. Backend request flow

Typical authenticated request:

1. Express router matches the route.
2. Authentication middleware verifies the bearer JWT where required.
3. Authorization middleware checks role where required.
4. Zod validation middleware validates request parameters, query, and body.
5. Controller translates HTTP input into a service call.
6. Service executes business logic and Prisma/database operations.
7. Controller returns the appropriate HTTP response.
8. Central error middleware formats unexpected and known application errors consistently.

Controllers must remain thin. Business rules belong in services. Do not put SQL/business workflows in route declarations.

## 3. Backend modules

### Auth
- Registration.
- Login.
- Password hashing and verification.
- JWT issuance.
- User identity/role response.

### Events
- Create event.
- List upcoming events.
- Search/filter upcoming events.
- Update event details.
- Delete event subject to booking-history restriction.
- Add seats.

### Bookings
- Create booking.
- List current user's bookings.
- Cancel a booking owned by the current user.
- Transactional availability and cancellation logic.

Modules may import shared configuration and the Prisma client. Avoid circular dependencies. Keep cross-module calls explicit and minimal.

## 4. Proposed backend structure

```text
backend/
  prisma/
    schema.prisma
    migrations/
    seed.ts
  src/
    config/
      env.ts
    middleware/
      authenticate.ts
      authorize.ts
      validate.ts
      error-handler.ts
    modules/
      auth/
        auth.routes.ts
        auth.controller.ts
        auth.service.ts
        auth.schema.ts
      events/
        events.routes.ts
        events.controller.ts
        events.service.ts
        events.schema.ts
      bookings/
        bookings.routes.ts
        bookings.controller.ts
        bookings.service.ts
        bookings.schema.ts
    app.ts
    server.ts
  tests/
  package.json
```

Add a file only when there is a real responsibility for it. Do not create empty abstraction layers or one-file-per-function structures.

`app.ts` configures Express and mounts routes/middleware. `server.ts` loads configuration and starts listening. Keep application creation separate from server startup so tests can import the app without opening a port.

## 5. Proposed frontend structure

```text
frontend/
  src/
    components/
    pages/
    layouts/
    context/
    hooks/
    services/
    types/
    App.tsx
    main.tsx
  package.json
```

- `pages/`: route-level screens.
- `components/`: reusable UI.
- `layouts/`: authenticated/admin page shells if needed.
- `context/`: authentication context.
- `services/`: API client and endpoint functions.
- `types/`: shared frontend TypeScript types.
- `hooks/`: only reusable hooks that actually emerge.

Use React Router for routing. Use React Context for authentication state and local component state for page-specific state. Do not add Redux or Zustand initially.

## 6. Explicitly excluded architecture

Do not introduce:
- Microservices or multiple backend deployments.
- Redis, Kafka, queues, or distributed locks.
- Kubernetes or cloud infrastructure.
- Generic repository pattern over Prisma.
- Dependency-injection framework.
- GraphQL, WebSockets, or API gateway.
- Redux/Zustand without a demonstrated need.
- Docker Compose or Playwright in the initial scope.

## 7. Configuration and environment

Load and validate environment variables centrally. Never hardcode secrets. Provide `.env.example` with placeholder values only. Do not commit `.env`, database credentials, or JWT secrets.

Required backend configuration should include at least:
- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `PORT`
- `NODE_ENV`

Use a strong local secret in `.env`; do not use the example placeholder as a real secret.
