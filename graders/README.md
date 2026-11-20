# Grader assets (private)

Do **not** include this folder in candidate zips.

## AI-assisted grading (Cursor / GitHub Copilot / M365 Copilot)

Human graders can paste a prompt into Copilot and have it mark the submission:

| File | Use |
|------|-----|
| [`COPILOT_GRADING_PROMPT.md`](COPILOT_GRADING_PROMPT.md) | Full instructions per tool + Prompt 1/2/3 |
| [`prompts/PASTE_INTO_COPILOT.txt`](prompts/PASTE_INTO_COPILOT.txt) | Single copy-paste prompt (self-contained rubric) |

**Cursor / GitHub Copilot:** open the candidate folder → paste Prompt 1.  
**M365 Copilot:** attach `src/`, OpenAPI, tests, README → paste Prompt 2 (or the paste file).  
Always treat AI output as a **draft**; confirm live/functional checks yourself.

## Automated draft grading

```bash
# From this repo (reference) or point at an unpacked submission:
npm run grade
npm run grade -- /path/to/candidate-submission
npm run grade -- /path/to/candidate-submission --live --track mid
npm run grade -- /path/to/candidate-submission --live --out ./jane-report.json
```

| Flag | Meaning |
|------|---------|
| *(path)* | Submission root (default: current directory) |
| `--live` | Also hit `API_BASE` (default `http://localhost:3000`) for functional scores |
| `--track junior\|mid\|senior` | Pass-floor calibration |
| `--base url` | Override API base for live checks |
| `--out file.json` | Write full JSON report |

**What it scores automatically**

- Static: DynamoDB/AWS patterns, middleware/repo/service signals, validation, tests, bonuses
- Live (`--live`): core + stretch HTTP behavior (A/B largely)

**What still needs a human**

- Architecture *quality* (not just folders existing)
- Nuanced OpenAPI field parity
- Whether their design trade-offs are sound

Treat output as a **draft** — confirm rows marked `~` (heuristic) or `?` (needs review).

## Rubric files

| File | Purpose |
|------|---------|
| [`GRADING_SCHEMA.md`](GRADING_SCHEMA.md) | Human rubric |
| [`grading-schema.json`](grading-schema.json) | Criteria ids / weights / hints (used by `grade.js`) |
| [`SCORECARD.md`](SCORECARD.md) | Manual score sheet |
| [`grade.js`](grade.js) | Draft grader CLI |
| [`smoke.js`](smoke.js) | Strict HTTP smoke (`npm run test:smoke`) |

## Postman

Import [`postman/Banking-API.postman_collection.json`](postman/Banking-API.postman_collection.json).

1. Start the API (`npm run setup && npm start`)
2. Run **Core** / **Stretch** folders

## Live interview follow-ups

See [`INTERVIEWER_FOLLOWUPS.md`](INTERVIEWER_FOLLOWUPS.md).
