# Grading schema — Banking API assessment (private)

Use this to **rank candidates** from a submission. Score is out of **100 base points** + up to **15 bonus**.

| Band | Total (base) | Typical hire signal |
|------|--------------|---------------------|
| Exceptional | 90–100 | Strong mid / senior |
| Strong | 75–89 | Solid mid |
| Competent | 60–74 | Junior–mid (hireable with coaching) |
| Below bar | 40–59 | Weak junior / incomplete |
| Fail | &lt; 40 | Do not advance |

**Rule of thumb:** Working core CRUD that matches OpenAPI beats unfinished “architecture theater.” Incomplete stretch should not tank a strong core.

**Level calibration**

| Track | Pass floor (base) | Expected stretch |
|-------|-------------------|------------------|
| Junior | ≥ 55 | Stretch optional |
| Mid | ≥ 70 | Deposits/withdrawals expected; transfer valued |
| Senior | ≥ 80 | Transfer + concurrency/consistency story + structure |

Companion files:

- [`grading-schema.json`](grading-schema.json) — machine-readable criteria (ids, max points, evidence hints)
- [`SCORECARD.md`](SCORECARD.md) — per-candidate fill-in form
- [`grade.js`](grade.js) — draft CLI grader (`npm run grade` / `npm run grade:live`)
- [`COPILOT_GRADING_PROMPT.md`](COPILOT_GRADING_PROMPT.md) — prompts for Cursor / GitHub Copilot / M365 Copilot
- [`prompts/PASTE_INTO_COPILOT.txt`](prompts/PASTE_INTO_COPILOT.txt) — one-shot pasteable grader prompt

---

## Category weights (100 base)

| # | Category | Max | What it measures |
|---|----------|-----|------------------|
| A | Functional correctness | 30 | Endpoints work; status codes; business rules |
| B | API / REST / OpenAPI | 15 | Contract compliance; HTTP semantics; errors |
| C | DynamoDB & AWS patterns | 20 | Keys, Query vs Scan, SDK usage, Lambda shape |
| D | Architecture & structure | 15 | Layers, repository, middleware, separation of concerns |
| E | Node.js & code quality | 10 | Clarity, validation, errors, async, config |
| F | Tests & verification | 10 | Automated or clear manual proof |
| | **Base total** | **100** | |
| G | Bonus / differentiators | +15 | Extras beyond the brief |

---

## A. Functional correctness — 30 pts

Score only what you can demonstrate (smoke/Postman/manual).

| Criterion | Pts | Junior | Mid+ |
|-----------|-----|--------|------|
| A1 Create + get customer | 6 | Required | Required |
| A2 Create account + get account (with balance) | 6 | Required | Required |
| A3 List accounts by customer | 5 | Required | Required |
| A4 Validation / 400 / 404 behavior on core paths | 5 | Partial OK | Expected solid |
| A5 Deposit + withdraw (incl. insufficient funds → 409) | 4 | Bonus | Expected |
| A6 Transfer between accounts | 4 | Bonus | Expected for senior; strong mid |

**Partial credit:** endpoint exists but wrong shape/status → half points max.

---

## B. API / REST / OpenAPI — 15 pts

| Criterion | Pts | Evidence |
|-----------|-----|----------|
| B1 Response bodies match OpenAPI schemas (`customerId`, `items`, etc.) | 5 | Diff vs `openapi/openapi.yaml` |
| B2 Correct status codes (`201` create, `404`, `400`, `409`) | 4 | Smoke / Postman |
| B3 Consistent error envelope `{ error, message }` | 3 | All failure paths |
| B4 Idempotent GETs; no side effects on read | 2 | Code review |
| B5 OpenAPI / docs updated if they added endpoints | 1 | Diff (stretch) |

---

## C. DynamoDB & AWS patterns — 20 pts

| Criterion | Pts | What “good” looks like |
|-----------|-----|------------------------|
| C1 Uses Document Client / AWS SDK v3 appropriately | 3 | `@aws-sdk/lib-dynamodb` commands |
| C2 Get by PK for single-item reads | 3 | `GetCommand` on `customerId` / `accountId` |
| C3 List-by-customer uses **Query + GSI**, not Scan | 5 | `CustomerIdIndex` |
| C4 Lambda-style handlers return API Gateway proxy responses | 3 | `{ statusCode, headers, body }` |
| C5 Conditional writes / optimistic concurrency on money movement | 4 | `ConditionExpression` on balance/status (stretch) |
| C6 Env-based table names / endpoint (local vs AWS-ready) | 2 | Uses `process.env` / provided `dynamodb.js` |

**Deduct:** full-table `Scan` for list-by-customer (−5 from C, floor 0 on C3).

---

## D. Architecture & structure — 15 pts

Reward clear layering. Fat handlers that still work can pass A–C; D separates mid/senior.

| Criterion | Pts | Signals |
|-----------|-----|---------|
| D1 Separation of concerns (handler ≠ all business + DB) | 4 | `services/` or use-cases; thin handlers |
| D2 Repository / data-access layer | 4 | `repositories/` or `dal/` wrapping DynamoDB |
| D3 Shared middleware or request pipeline | 4 | validation middleware, error middleware, logging wrapper around handlers |
| D4 MVC-ish or clean module boundaries | 3 | routes/handlers → controller/service → model/repo; no circular mess |

**Scoring guide for D**

| Score band | Meaning |
|------------|---------|
| 12–15 | Clear layers + middleware + repo; easy to extend |
| 8–11 | Some extraction (helpers/services) but handlers still heavy |
| 4–7 | Only stock `lib/` helpers; all logic in handlers |
| 0–3 | Copy-paste, unclear modules, dead code |

**Note:** “MVC” in serverless is usually **Handler (controller) → Service → Repository**. Do not require Express-style folders if the same separation exists.

---

## E. Node.js & code quality — 10 pts

| Criterion | Pts | Best-practice bar |
|-----------|-----|-------------------|
| E1 Input validation before writes | 3 | Required fields, types, email, enums, amount &gt; 0 |
| E2 Centralized error handling (no swallowed errors) | 2 | try/catch → mapped HTTP; logs server errors |
| E3 Async/await used correctly; no unhandled rejections | 2 | Consistent promises |
| E4 Readable naming, small functions, little duplication | 2 | Review judgment |
| E5 No secrets committed; config via env | 1 | `.env` gitignored |

---

## F. Tests & verification — 10 pts

| Criterion | Pts | Evidence |
|-----------|-----|----------|
| F1 Happy-path coverage for core endpoints | 4 | Jest/Mocha/node:test or scripted curl |
| F2 At least one negative/error case automated | 3 | 400/404/409 |
| F3 README/NOTES with how to run + sample calls | 2 | Submission docs |
| F4 Stretch tests (transfer / insufficient funds) | 1 | Mid+ |

Manual-only demo with a clear checklist → max **4** in F (cap).

---

## G. Bonus — up to +15 (does not hide a broken core)

| Bonus | Pts | Examples |
|-------|-----|----------|
| G1 Idempotency keys on transfer/deposit | 0–3 | Header + DynamoDB record |
| G2 Structured logging / request id | 0–2 | Correlation across handler |
| G3 Pagination on list accounts | 0–2 | `limit` / cursor |
| G4 Money handled safely (integer cents or consistent rounding) | 0–2 | Avoid float drift |
| G5 Auth sketch (API key middleware) | 0–2 | Without overbuilding |
| G6 TransactWrite for transfer | 0–3 | True multi-item atomicity |
| G7 Thoughtful NOTES.md on trade-offs / races | 0–2 | Senior signal |
| G8 Extra quality (TypeScript, lint, CI) | 0–2 | Only if submission still easy to run |

Cap bonus at **+15**.

---

## How to grade a submission (process)

1. **Setup** their zip/repo: `npm install && npm run setup && npm start`
2. **Functional** — run Postman Core (+ Stretch if claimed) or `npm run test:smoke` if compatible
3. **Code review** — walk `src/` against categories C–E (use `grading-schema.json` ids)
4. **Fill** [`SCORECARD.md`](SCORECARD.md); compute base + bonus
5. **Rank** candidates by total; break ties with D (architecture) then C (DynamoDB) then interview follow-ups

### Anti-patterns (automatic deductions)

Apply on top of category scores (document on scorecard):

| Anti-pattern | Deduction |
|--------------|-----------|
| Scan for list-by-customer | −5 (already in C3; don’t double-count) |
| Hardcoded AWS credentials in source | −5 + fail E5 |
| Money movement without any balance check | −4 from A5/A6 |
| Returns 200 for create | −2 from B2 |
| Solution doesn’t run after documented steps | Cap total at 40 |

---

## Quick rank matrix (optional)

Map totals to recommendation:

| Total | Recommendation |
|-------|----------------|
| ≥ 90 | Strong yes — mid/senior |
| 75–89 | Yes — mid (or strong junior) |
| 60–74 | Lean yes — junior; coach on architecture |
| 50–59 | Hold — interview follow-ups decide |
| &lt; 50 | No |

---

## Mapping to interview follow-ups

If score is mid-band (60–80), use [`INTERVIEWER_FOLLOWUPS.md`](INTERVIEWER_FOLLOWUPS.md):

1. Idempotency key → probes G1 / concurrency (C5)
2. Close account → probes D1–D3 and status checks across handlers
