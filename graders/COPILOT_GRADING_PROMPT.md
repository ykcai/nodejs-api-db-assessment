# AI-assisted grading prompts (private)

Use these prompts with **Cursor**, **GitHub Copilot Chat**, or **Microsoft 365 Copilot** so a human grader can score a candidate submission against the banking API rubric.

The AI produces a **draft scorecard**. The human still confirms functional results (Postman/smoke/`npm run grade:live`) and signs off.

---

## Quick start by tool

### A) Cursor (preferred)

1. Open the **candidate submission** folder as the workspace (not the reference solution).
2. Optionally `@`-mention `openapi/openapi.yaml` and this prompt file if you keep grader assets nearby.
3. Paste **Prompt 1 — Full grade** below into Agent/Chat.
4. Fill track/name placeholders first.

### B) GitHub Copilot Chat (VS Code / github.com)

1. Open the submission repo/folder in VS Code, or open the PR.
2. In Copilot Chat, paste **Prompt 1**.
3. If chat cannot see the whole repo, add:  
   `Search the workspace for handlers, services, repositories, middleware, tests, and OpenAPI.`
4. For PR review: open the PR → Copilot → paste **Prompt 1** and ask it to use the PR diff + repo files.

### C) Microsoft 365 Copilot (no IDE / limited repo access)

M365 Copilot cannot reliably browse a private git tree. Use **file upload / attach**:

1. Unzip the submission.
2. Attach (or paste) at least:
   - all of `src/` (handlers, lib, and any services/repos/middleware)
   - `openapi/openapi.yaml` (if present)
   - `package.json`, `serverless.yml` or equivalent
   - any `tests/` or `*test*` files
   - `README.md` / `NOTES.md` if present
   - this file **or** `GRADING_SCHEMA.md` + empty `SCORECARD.md`
3. Paste **Prompt 2 — M365 compact** (self-contained rubric).
4. If the package is large, attach a zip and say: “Extract and grade using the rubric in my message.”

**Tip:** Create a single `submission-bundle.zip` with only those paths before uploading.

---

## Prompt 1 — Full grade (Cursor / GitHub Copilot)

Copy everything in the block:

```text
You are a senior staff engineer grading a take-home Node.js assessment that mimics API Gateway → Lambda → DynamoDB.

CANDIDATE: {{NAME_OR_ID}}
TRACK: {{junior|mid|senior}}
REVIEWER: {{YOUR_NAME}}
DATE: {{YYYY-MM-DD}}
FUNCTIONAL_EVIDENCE (optional; if empty, mark A/B as “needs live verification” and score only from code):
{{Paste smoke/Postman notes, or "not run yet"}}

## Your job
1. Explore THIS workspace/submission (not any answer key).
2. Grade against the rubric below (100 base + 15 bonus).
3. Output a filled scorecard in the exact Markdown format at the end.
4. For every criterion: give a score, 1–3 evidence bullets with file paths / symbols, and confidence: high | medium | low.
5. Do NOT invent files, tests, or runtime behavior you did not see.
6. If functional tests were not provided, score A1–A6 and B1–B2 from code intent only and cap confidence at medium; note “needs live verification”.
7. Prefer evidence over vibe. Working OpenAPI-aligned CRUD beats unfinished architecture theater.
8. Incomplete stretch should not destroy a strong core.

## Pass floors (base score)
- junior ≥ 55
- mid ≥ 70
- senior ≥ 80

## Rubric (max points)

### A Functional correctness (30)
- A1 Create+get customer (6)
- A2 Create+get account including balance (6)
- A3 List accounts by customer (5)
- A4 Core 400/404 behavior (5)
- A5 Deposit/withdraw + 409 insufficient funds (4) — expected mid+
- A6 Transfer (4) — expected senior; valued mid

### B API / REST / OpenAPI (15)
- B1 Response shapes match OpenAPI (5)
- B2 Correct status codes 201/400/404/409 (4)
- B3 Error envelope { error, message } (3)
- B4 GETs have no side effects (2)
- B5 Docs/OpenAPI updated if they added endpoints (1)

### C DynamoDB & AWS patterns (20)
- C1 AWS SDK v3 Document Client / commands (3)
- C2 Single-item Get by PK (3)
- C3 List-by-customer uses Query + GSI (CustomerIdIndex), NOT Scan (5)
- C4 Lambda/API Gateway proxy response { statusCode, headers, body } (3)
- C5 Conditional writes / concurrency on money movement (4)
- C6 Env-based table/endpoint config (2)

### D Architecture & structure (15)
Serverless MVC ≈ Handler(controller) → Service → Repository.
- D1 Separation of concerns / thin handlers (4)
- D2 Repository / DAL wrapping DynamoDB (4)
- D3 Shared middleware or handler pipeline (validation/errors/logging/auth) (4)
- D4 Clear layered / MVC-style boundaries (3)

### E Node.js & code quality (10)
- E1 Input validation before writes (3)
- E2 Consistent error handling (2)
- E3 Correct async/await (2)
- E4 Readable, low duplication (2)
- E5 No secrets in repo; env config (1)

### F Tests & verification (10)
- F1 Automated happy-path core tests (4)
- F2 At least one automated negative case (3)
- F3 Run instructions / samples in README or NOTES (2)
- F4 Stretch tests (1)
If only manual demo notes exist, cap category F at 4 total.

### G Bonus (cap +15)
G1 Idempotency keys · G2 Structured logging/request id · G3 Pagination · G4 Safe money (cents/rounding) · G5 API key/auth middleware · G6 TransactWrite · G7 NOTES trade-offs · G8 TS/lint/CI

## Penalties / flags
- Scan for list-by-customer → C3 = 0
- Hardcoded cloud credentials → E5 = 0 and note −5
- Money movement with no balance guard → cut A5/A6
- Create returns 200 instead of 201 → cut B2
- Won’t run via documented steps → cap grand total at 40 (only if functional evidence says so)

## What to inspect
- src/handlers, src/services, src/repositories, src/middleware, src/lib (or equivalents)
- serverless.yml / function exports
- openapi/** or swagger
- tests/**, package.json scripts
- README.md, NOTES.md
- Search for: ScanCommand, QueryCommand, CustomerIdIndex, ConditionExpression, TransactWrite, Idempotency-Key, middleware, repository

## Output format (Markdown only)
1) Executive summary (5–8 lines): strengths, gaps, hire recommendation for TRACK
2) Architecture snapshot: middleware? repository? service layer? (yes/no + paths)
3) Filled scorecard tables for A–G with Score + Evidence columns
4) Subtotals, base/100, bonus/15, grand total, band, recommendation
5) “Human must verify” checklist (bullet list)
6) Optional: 2 interview follow-up questions tailored to THIS submission’s weak spots

Bands (using base+bonus, treat like 0–100 feel on total capped messaging):
- 90+: exceptional / strong mid-senior
- 75–89: strong mid
- 60–74: competent junior–mid
- 40–59: below bar
- <40: fail

Recommendations: strong_yes_mid_senior | yes_mid_or_strong_junior | lean_yes_junior | hold_for_interview | no

Begin grading now.
```

---

## Prompt 2 — M365 Copilot compact (attach files)

Use when the model cannot open a git workspace. Attach code first, then paste:

```text
Grade the attached Node.js banking API take-home (API Gateway → Lambda → DynamoDB style).

Candidate: {{NAME}} | Track: {{junior|mid|senior}} | Reviewer: {{NAME}} | Date: {{DATE}}
Functional evidence: {{not run / paste results}}

I attached the submission source (handlers/services/repos/middleware/lib), OpenAPI if any, package/serverless config, tests, and README/NOTES.

Score 100 base + 15 bonus using these categories:
A Functional 30 (CRUD customers/accounts/balance; stretch deposit/withdraw/transfer)
B API/OpenAPI 15 (shapes, status codes, {error,message})
C DynamoDB/AWS 20 (SDK v3, Get by PK, Query+GSI not Scan, Lambda proxy response, ConditionExpression, env config)
D Architecture 15 (thin handlers, repository/DAL, middleware pipeline, service layer / MVC-style)
E Node quality 10 (validation, errors, async, readability, no secrets)
F Tests 10 (automated happy + negative; cap 4 if manual-only)
G Bonus 15 (idempotency, requestId/logging, pagination, safe money, API key middleware, TransactWrite, NOTES, TS/CI)

Rules:
- Cite file names for every score.
- Don’t invent runtime behavior; if unsure mark confidence low and “needs live verification”.
- Query+GSI required for list-by-customer; Scan is a hard miss on C3.
- Output: executive summary, architecture yes/no, score tables A–G, totals, band, recommendation, human verify checklist.

Pass floors: junior 55, mid 70, senior 80 (base points).
```

---

## Prompt 3 — Follow-up only (after scorecard exists)

```text
Here is a draft scorecard for a banking API take-home:

{{PASTE_SCORECARD}}

Act as the hiring interviewer. Propose:
1) The single highest-signal code walkthrough question for this candidate
2) One “change request” (idempotency OR close-account style) that forces them to step through THEIR files
Keep each under 8 minutes. Tie questions to weak or unscored criteria.
```

---

## Human grader checklist

Before accepting an AI score as final:

- [ ] Ran Core Postman folder or `npm run grade:live` / smoke against their running app
- [ ] Confirmed C3 (Query vs Scan) by opening the list-accounts code
- [ ] Confirmed D scores reflect real separation (not empty folders)
- [ ] Re-checked E5 for secrets
- [ ] Adjusted A/B if AI marked “needs live verification”
- [ ] Saved filled `SCORECARD.md` copy under your hiring notes (not in the candidate zip)

---

## Related files

| File | Role |
|------|------|
| [`GRADING_SCHEMA.md`](GRADING_SCHEMA.md) | Full rubric |
| [`grading-schema.json`](grading-schema.json) | Machine-readable criteria |
| [`SCORECARD.md`](SCORECARD.md) | Blank form to paste AI output into |
| [`grade.js`](grade.js) | Optional CLI draft before/after AI review |
| [`INTERVIEWER_FOLLOWUPS.md`](INTERVIEWER_FOLLOWUPS.md) | Live follow-up bank |
