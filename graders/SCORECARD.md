# Candidate scorecard

Copy one per submission. Rubric: [`GRADING_SCHEMA.md`](GRADING_SCHEMA.md) · IDs: [`grading-schema.json`](grading-schema.json)

## Candidate

| Field | Value |
|-------|-------|
| Name / ID | |
| Track (junior / mid / senior) | |
| Submission link / zip | |
| Reviewer | |
| Date | |
| Functional check (Postman / smoke / manual) | |

## Scores

### A — Functional correctness (/30)

| ID | Criterion | Max | Score | Notes |
|----|-----------|-----|-------|-------|
| A1 | Create + get customer | 6 | | |
| A2 | Create + get account + balance | 6 | | |
| A3 | List accounts by customer | 5 | | |
| A4 | Core 400/404 behavior | 5 | | |
| A5 | Deposit / withdraw (+ 409) | 4 | | |
| A6 | Transfer | 4 | | |
| | **A subtotal** | **30** | | |

### B — API / REST / OpenAPI (/15)

| ID | Criterion | Max | Score | Notes |
|----|-----------|-----|-------|-------|
| B1 | Schema / field match | 5 | | |
| B2 | Status codes | 4 | | |
| B3 | Error envelope | 3 | | |
| B4 | Safe GETs | 2 | | |
| B5 | Docs updated if extended | 1 | | |
| | **B subtotal** | **15** | | |

### C — DynamoDB & AWS (/20)

| ID | Criterion | Max | Score | Notes |
|----|-----------|-----|-------|-------|
| C1 | SDK v3 / Document Client | 3 | | |
| C2 | Get by PK | 3 | | |
| C3 | Query + GSI (not Scan) | 5 | | |
| C4 | Lambda proxy responses | 3 | | |
| C5 | Conditional writes / concurrency | 4 | | |
| C6 | Env-based config | 2 | | |
| | **C subtotal** | **20** | | |

### D — Architecture (/15)

| ID | Criterion | Max | Score | Notes |
|----|-----------|-----|-------|-------|
| D1 | Separation of concerns | 4 | | |
| D2 | Repository / DAL | 4 | | |
| D3 | Middleware / pipeline | 4 | | |
| D4 | MVC-style boundaries | 3 | | |
| | **D subtotal** | **15** | | |

Architecture signals observed:

- [ ] Middleware (validation / errors / logging / auth)
- [ ] Repository layer
- [ ] Service layer (handlers thin)
- [ ] Other: _______________

### E — Node.js & code quality (/10)

| ID | Criterion | Max | Score | Notes |
|----|-----------|-----|-------|-------|
| E1 | Input validation | 3 | | |
| E2 | Error handling | 2 | | |
| E3 | Async correctness | 2 | | |
| E4 | Readability / DRY | 2 | | |
| E5 | No secrets / env config | 1 | | |
| | **E subtotal** | **10** | | |

### F — Tests & verification (/10)

| ID | Criterion | Max | Score | Notes |
|----|-----------|-----|-------|-------|
| F1 | Happy-path automation | 4 | | |
| F2 | Negative-case automation | 3 | | |
| F3 | Run docs / samples | 2 | | |
| F4 | Stretch tests | 1 | | |
| | **F subtotal** | **10** | | |

Manual-only? (cap F at 4): [ ] yes

### G — Bonus (/15 cap)

| ID | Item | Max | Score | Notes |
|----|------|-----|-------|-------|
| G1 | Idempotency | 3 | | |
| G2 | Structured logging | 2 | | |
| G3 | Pagination | 2 | | |
| G4 | Safe money | 2 | | |
| G5 | Auth middleware | 2 | | |
| G6 | TransactWrite | 3 | | |
| G7 | NOTES trade-offs | 2 | | |
| G8 | TS / lint / CI | 2 | | |
| | **G subtotal (≤15)** | **15** | | |

## Penalties / caps

| ID | Applied? | Impact | Notes |
|----|----------|--------|-------|
| P1 Scan for list | [ ] | C3 → 0 | |
| P2 Hardcoded creds | [ ] | −5 + E5 fail | |
| P3 No balance guard | [ ] | −4 A5/A6 | |
| P4 Create as 200 | [ ] | −2 B2 | |
| P5 Won’t run | [ ] | Cap total 40 | |

## Totals

| | Points |
|--|--------|
| Base (A–F) | /100 |
| Bonus (G) | /15 |
| Penalties (if flat) | |
| **Grand total** | |
| Band | |
| Recommendation | strong_yes / yes / lean_yes / hold / no |

## Reviewer summary (3–5 lines)

Strengths:

Gaps:

Interview follow-up suggested: [ ] Idempotency  [ ] Close account  [ ] Other: ________
