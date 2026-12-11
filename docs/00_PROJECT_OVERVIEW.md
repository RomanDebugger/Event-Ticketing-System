# Project Overview

## Objective

Build a full-stack Event Ticket Booking System that satisfies the Incubyte TDD Kata assessment. The system supports user registration and login, upcoming event discovery and search, event administration, ticket booking, booking history, and cancellation.

## Approved stack

- Frontend: React, TypeScript, Vite, Tailwind CSS.
- Backend: Node.js, TypeScript, Express.
- Database: PostgreSQL.
- ORM and migrations: Prisma.
- Request validation: Zod.
- Authentication: JWT bearer tokens.
- Tests: Vitest, Supertest, React Testing Library.
- Password hashing: bcrypt.

Docker Compose and Playwright are deferred. They are not part of the initial implementation scope.

## Architecture

A modular monolith: one Express application, one PostgreSQL database, and three backend feature modules:

1. Auth
2. Events
3. Bookings

The frontend is a single-page React application. The backend is the authority for authentication, authorization, validation, event state, booking rules, and seat availability.

## Core principle

Correctness of booking and cancellation takes priority over decorative features. Never oversell seats, create a booking without reducing availability, restore seats more than once, or alter historical booking prices when an event price changes.

## Repository assumptions

The repository and its initial Git commit already exist. Do not run `git init`, replace the repository, or discard existing work. Keep the assessment PDF unchanged at `docs/assessment/INCUBYTE_ASSESSMENT.pdf`.
