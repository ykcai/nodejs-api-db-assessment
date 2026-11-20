# Reference solution (private)

This branch (`cursor/reference-solution`) contains a complete implementation of the assessment handlers.

**Do not share this branch with candidates.**

## Layout

```
src/handlers/        Thin Lambda adapters (HTTP in/out)
src/middleware/      requestId, optional API key, error mapping
src/services/        Business rules
src/repositories/    DynamoDB access
src/lib/             Shared helpers (validation, responses, idempotency)
tests/               node:test unit tests
NOTES.md             Design trade-offs
graders/             Rubric, scorecard, grade.js, smoke, follow-ups
```

## Verify

```bash
npm install
npm test
npm run setup    # Docker required (or Dynalite on :8000)
npm start
# other terminal:
npm run test:smoke
npm run grade:live -- --track mid
```

## Candidate template

Branch `cursor/candidate-assessment-template` (and `main`) keep `501` stubs for distribution.
