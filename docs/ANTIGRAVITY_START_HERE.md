# Antigravity: Start Here

You are the implementation agent for this Event Ticket Booking System assessment.

## Before changing anything

1. Read `docs/assessment/INCUBYTE_ASSESSMENT.pdf` in full.
2. Read every Markdown file in `docs/`, especially:
   - `00_PROJECT_OVERVIEW.md`
   - `01_REQUIREMENTS.md`
   - `02_ARCHITECTURE.md`
   - `03_DATABASE_DESIGN.md`
   - `04_API_CONTRACT.md`
   - `05_BUSINESS_RULES.md`
   - `06_TEST_STRATEGY.md`
   - `07_ENGINEERING_GUIDELINES.md`
   - `08_AI_AGENT_GUIDELINES.md`
   - `09_IMPLEMENTATION_PLAN.md`
   - `10_ARCHITECTURAL_DECISIONS.md`
   - `SESSION_HANDOFF.md`
3. Inspect the existing repository, Git status, existing commits, and installed tooling. Do not reinitialize Git or overwrite existing work.
4. Treat the assessment PDF as the source of truth for submission requirements. Treat the approved architecture documents as the implementation contract.
5. If a document appears to conflict with the assessment, stop and report the exact conflict. Do not silently invent a resolution.
6. Do not start implementation until you have completed this read-through and provided a concise implementation-readiness summary, including any genuine blockers or contradictions. Do not repeat architecture brainstorming already resolved in the documents.

## Implementation behavior

- Follow the implementation order in `09_IMPLEMENTATION_PLAN.md`.
- Work in small, coherent increments.
- Use TDD: write a failing test, implement the minimum behavior, make it pass, then refactor.
- Do not implement multiple unrelated phases in one unreviewable change.
- Before each implementation increment, state the scope and expected files briefly. After it, report changed files, tests run, results, and any remaining risks.
- Do not add technologies, infrastructure, abstractions, endpoints, or features merely because they are conventional.
- Do not introduce Docker Compose, Playwright, Redis, microservices, Redux/Zustand, a generic repository layer, or a dependency-injection framework in the initial implementation.
- Never weaken a business rule or test to make implementation easier.
- Do not claim a test passed unless you actually ran it and observed the result.
- Preserve the existing repository and initial commit. Do not rewrite Git history.
- Ask for clarification only when a genuine contradiction or missing decision blocks correct implementation. Otherwise follow the documented decisions.

## Scope control

The goal is a correct, understandable assessment-quality prototype—not a production-scale ticketing platform. Prefer the simplest implementation that satisfies the documented behavior and can be explained by the student.
