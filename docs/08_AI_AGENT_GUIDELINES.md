# AI Agent Operating Guidelines

These instructions govern Antigravity and any other AI coding agent used on this assessment.

## 1. Authority order

1. Original assessment PDF: authoritative for assessment requirements and deliverables.
2. Approved architecture and business-rule documents in this directory: implementation decisions.
3. Existing repository state: authoritative for what has already been created or changed.
4. Agent suggestions: suggestions only; they do not override the above.

If two authoritative sources conflict, stop and report the exact conflict with file/section references. Do not silently choose.

## 2. Before implementation

- Read the complete assessment PDF and all project documentation.
- Inspect repository files and Git history.
- Check current branch and working tree.
- Identify already-installed dependencies and existing code before changing them.
- Do not reinitialize Git.
- Do not overwrite the assessment PDF or existing user work.
- Report readiness and genuine blockers before implementation.

## 3. Scope discipline

- Implement only the approved scope.
- Do not add new endpoints, dependencies, architectural patterns, infrastructure, or features without approval.
- Do not re-open settled architecture decisions without evidence of a real blocker.
- Docker Compose and Playwright are deferred.
- Do not add Redis, microservices, queues, generic repository abstractions, DI frameworks, or Redux/Zustand.
- Prefer a small, understandable implementation over speculative extensibility.

## 4. Work increment protocol

For each bounded increment:
1. State the goal and expected scope briefly.
2. Inspect relevant existing code.
3. Write/update tests first.
4. Implement the smallest correct change.
5. Run focused tests and relevant regressions.
6. Review the diff for unrelated changes, security issues, and missed edge cases.
7. Report changed files, commands executed, actual results, and remaining risks.
8. Stop for review before moving into a materially different phase.

Do not modify unrelated files. Do not generate huge code dumps in chat when editing the repository directly is possible.

## 5. Verification and honesty

- Never claim code was tested unless the command ran and the result was observed.
- Distinguish tests written from tests executed.
- Do not claim concurrency safety based only on mocked unit tests.
- Do not weaken or delete tests to make the suite pass.
- Do not hide skipped tests or warnings.
- Report migration and seed execution status accurately.
- Review generated code for correctness; AI output is not automatically trusted.

## 6. Student ownership and explainability

The student must understand and be able to explain the code. Prefer straightforward code and explain non-obvious decisions. Do not use sophisticated patterns merely to make the project look advanced. Highlight the transaction and locking implementation for review.

## 7. AI usage and Git attribution

The assessment requires transparent AI usage:
- Preserve complete chat histories in root `prompts/` in original export formats where possible.
- Do not replace complete histories with summaries.
- Include each tool/session used for this assessment.
- Add the requested `Co-authored-by:` trailer to commits where AI contributed.
- Help maintain factual notes for README's `My AI Usage` section, but do not invent the student's personal reflection.
