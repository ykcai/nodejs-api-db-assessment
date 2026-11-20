"use strict";

/**
 * Draft grader for Banking API assessment submissions.
 *
 * Usage:
 *   npm run grade
 *   npm run grade -- --live
 *   npm run grade -- /path/to/submission --live --out ./report.json
 *   npm run grade -- --track mid
 *
 * Combines:
 *   1) Static code scan (architecture, DynamoDB/AWS patterns, Node practices)
 *   2) Optional live HTTP checks against a running API (API_BASE)
 *
 * Output is a DRAFT scorecard — architecture/quality still need human review.
 */

const fs = require("fs");
const path = require("path");

const SCHEMA_PATH = path.join(__dirname, "grading-schema.json");
const DEFAULT_BASE = process.env.API_BASE || "http://localhost:3000";

function parseArgs(argv) {
  const args = {
    target: process.cwd(),
    live: false,
    out: null,
    track: "mid",
    base: DEFAULT_BASE,
  };

  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--live") args.live = true;
    else if (a === "--out") args.out = argv[++i];
    else if (a === "--track") args.track = argv[++i];
    else if (a === "--base") args.base = argv[++i];
    else if (a === "--help" || a === "-h") args.help = true;
    else if (!a.startsWith("-")) positional.push(a);
  }
  if (positional[0]) args.target = path.resolve(positional[0]);
  return args;
}

function loadSchema() {
  return JSON.parse(fs.readFileSync(SCHEMA_PATH, "utf8"));
}

function walkFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "dist") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (/\.(js|ts|mjs|cjs|json|yml|yaml|md)$/i.test(entry.name)) acc.push(full);
  }
  return acc;
}

function collectCorpus(targetDir) {
  const roots = ["src", "test", "tests", "lib", "__tests__"].map((r) =>
    path.join(targetDir, r)
  );
  const files = [];
  for (const root of roots) walkFiles(root, files);

  // Also top-level docs / config often relevant
  for (const extra of [
    "README.md",
    "NOTES.md",
    "package.json",
    "serverless.yml",
    "openapi/openapi.yaml",
    ".github",
  ]) {
    const p = path.join(targetDir, extra);
    if (fs.existsSync(p)) {
      if (fs.statSync(p).isDirectory()) walkFiles(p, files);
      else files.push(p);
    }
  }

  const unique = [...new Set(files)];
  const texts = unique.map((f) => {
    try {
      return { file: f, text: fs.readFileSync(f, "utf8") };
    } catch {
      return { file: f, text: "" };
    }
  });

  return {
    files: unique,
    texts,
    blob: texts.map((t) => t.text).join("\n"),
    rel: (abs) => path.relative(targetDir, abs) || abs,
  };
}

function has(blob, pattern) {
  if (pattern instanceof RegExp) return pattern.test(blob);
  return blob.includes(pattern);
}

function hasAny(blob, patterns) {
  return patterns.some((p) => has(blob, p));
}

function countMatches(blob, pattern) {
  const re = pattern instanceof RegExp ? pattern : new RegExp(escapeRegExp(pattern), "g");
  const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
  const global = new RegExp(re.source, flags);
  return [...blob.matchAll(global)].length;
}

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function dirExists(target, rel) {
  return fs.existsSync(path.join(target, rel));
}

function scoreCriterion(id, maxPoints, awarded, evidence, confidence = "auto") {
  const score = Math.max(0, Math.min(maxPoints, awarded));
  return {
    id,
    maxPoints,
    score,
    evidence,
    confidence, // auto | heuristic | live | needs_review
  };
}

function analyzeStatic(target, corpus) {
  const { blob, files, rel } = corpus;
  const results = {};
  const penalties = [];
  const signals = {
    middleware: false,
    repository: false,
    serviceLayer: false,
    mvcOrLayered: false,
  };

  // --- C DynamoDB / AWS ---
  const usesDocClient = hasAny(blob, [
    "@aws-sdk/lib-dynamodb",
    "DynamoDBDocumentClient",
    "GetCommand",
    "PutCommand",
    "QueryCommand",
  ]);
  results.C1 = scoreCriterion(
    "C1",
    3,
    usesDocClient ? 3 : has(blob, "aws-sdk") ? 1 : 0,
    usesDocClient
      ? ["AWS SDK v3 Document Client / commands detected"]
      : ["No @aws-sdk/lib-dynamodb usage found"]
  );

  const usesGet = has(blob, "GetCommand") || has(blob, "getItem") || has(blob, ".get(");
  results.C2 = scoreCriterion(
    "C2",
    3,
    has(blob, "GetCommand") ? 3 : usesGet ? 1 : 0,
    has(blob, "GetCommand")
      ? ["GetCommand present"]
      : ["No GetCommand — verify single-item reads manually"]
  );

  const usesQuery =
    has(blob, "QueryCommand") || has(blob, "CustomerIdIndex") || /\.query\s*\(/i.test(blob);
  const usesScanForList =
    has(blob, "ScanCommand") &&
    (has(blob, "list") || has(blob, "CustomerId") || has(blob, "accounts"));
  if (usesQuery && has(blob, "CustomerIdIndex")) {
    results.C3 = scoreCriterion("C3", 5, 5, [
      "QueryCommand + CustomerIdIndex detected",
    ]);
  } else if (usesQuery) {
    results.C3 = scoreCriterion("C3", 5, 4, [
      "Query usage detected — confirm GSI CustomerIdIndex",
    ], "heuristic");
  } else if (usesScanForList || has(blob, "ScanCommand")) {
    results.C3 = scoreCriterion("C3", 5, 0, [
      "ScanCommand detected — likely incorrect for list-by-customer",
    ]);
    penalties.push({ id: "P1", name: "Scan used for list-by-customer", note: "C3 scored 0" });
  } else {
    results.C3 = scoreCriterion("C3", 5, 0, ["No Query/GSI usage found"], "heuristic");
  }

  const proxyShape =
    has(blob, "statusCode") && has(blob, "body") && (has(blob, "JSON.stringify") || has(blob, "headers"));
  results.C4 = scoreCriterion(
    "C4",
    3,
    proxyShape ? 3 : has(blob, "statusCode") ? 1 : 0,
    proxyShape
      ? ["API Gateway proxy response shape (statusCode/body) found"]
      : ["Proxy response shape unclear"]
  );

  const conditional =
    has(blob, "ConditionExpression") || has(blob, "TransactWriteItems") || has(blob, "TransactWriteCommand");
  results.C5 = scoreCriterion(
    "C5",
    4,
    has(blob, "ConditionExpression") ? 4 : has(blob, "TransactWrite") ? 4 : 0,
    conditional
      ? ["Conditional write / transaction API detected"]
      : ["No ConditionExpression/TransactWrite — stretch concurrency not evidenced"]
  );

  const envConfig =
    has(blob, "process.env") &&
    hasAny(blob, ["CUSTOMERS_TABLE", "ACCOUNTS_TABLE", "DYNAMODB_ENDPOINT", "TABLE"]);
  results.C6 = scoreCriterion(
    "C6",
    2,
    envConfig ? 2 : has(blob, "process.env") ? 1 : 0,
    envConfig ? ["Env-based table/endpoint config found"] : ["Limited env config signals"]
  );

  // --- D Architecture ---
  signals.serviceLayer =
    dirExists(target, "src/services") ||
    dirExists(target, "services") ||
    hasAny(blob, ["services/", "/service", "Service("]);
  signals.repository =
    dirExists(target, "src/repositories") ||
    dirExists(target, "src/repository") ||
    dirExists(target, "src/dal") ||
    hasAny(blob, [
      "repositories/",
      "repository",
      "CustomerRepository",
      "AccountRepository",
      "dataAccess",
      "/dal/",
    ]);
  signals.middleware =
    dirExists(target, "src/middleware") ||
    dirExists(target, "middleware") ||
    hasAny(blob, [
      "middy",
      "withErrorHandler",
      "withValidation",
      "withMiddleware",
      "middleware/",
      "compose(",
    ]);
  signals.mvcOrLayered =
    (signals.serviceLayer && signals.repository) ||
    dirExists(target, "src/controllers") ||
    dirExists(target, "src/use-cases") ||
    dirExists(target, "src/domain") ||
    hasAny(blob, ["use-cases/", "controllers/"]);

  // Thin handlers heuristic: handler files not huge + service imports
  const handlerFiles = files.filter((f) => /handlers|controller/i.test(f) && f.endsWith(".js"));
  let thinHandlers = false;
  if (handlerFiles.length) {
    const sizes = handlerFiles.map((f) => fs.statSync(f).size);
    const avg = sizes.reduce((a, b) => a + b, 0) / sizes.length;
    thinHandlers = avg < 3500 && signals.serviceLayer;
  }

  results.D1 = scoreCriterion(
    "D1",
    4,
    thinHandlers ? 4 : signals.serviceLayer ? 3 : 1,
    [
      signals.serviceLayer ? "Service layer signals found" : "No clear service layer",
      thinHandlers ? "Handlers look relatively thin" : "Handlers may own most logic",
    ],
    "heuristic"
  );

  results.D2 = scoreCriterion(
    "D2",
    4,
    signals.repository ? 4 : 0,
    signals.repository
      ? ["Repository / DAL signals found"]
      : ["No repository layer detected — award manually if present under other names"],
    "heuristic"
  );

  results.D3 = scoreCriterion(
    "D3",
    4,
    signals.middleware ? 4 : has(blob, "parseJsonBody") && has(blob, "badRequest") ? 1 : 0,
    signals.middleware
      ? ["Middleware / handler pipeline signals found"]
      : ["No middleware folder/wrapper — shared helpers alone score low here"],
    "heuristic"
  );

  results.D4 = scoreCriterion(
    "D4",
    3,
    signals.mvcOrLayered ? 3 : signals.serviceLayer || signals.repository ? 1 : 0,
    signals.mvcOrLayered
      ? ["Layered / MVC-style structure detected"]
      : ["Flat handler-centric structure"],
    "heuristic"
  );

  // --- E Node quality ---
  const validationLib = hasAny(blob, ["joi", "zod", "ajv", "yup", "class-validator"]);
  const validationMod =
    dirExists(target, "src/lib/validation.js") ||
    dirExists(target, "src/validation") ||
    has(blob, "isValidEmail") ||
    has(blob, "validate");
  results.E1 = scoreCriterion(
    "E1",
    3,
    validationLib ? 3 : validationMod ? 3 : has(blob, "badRequest") ? 1 : 0,
    validationLib || validationMod
      ? ["Validation helpers/library detected"]
      : ["Only light validation signals"]
  );

  const errorHandling =
    has(blob, "try") &&
    (has(blob, "serverError") || has(blob, "catch") || has(blob, "AppError"));
  results.E2 = scoreCriterion(
    "E2",
    2,
    errorHandling ? 2 : has(blob, "catch") ? 1 : 0,
    errorHandling ? ["try/catch + mapped errors detected"] : ["Error handling unclear"]
  );

  results.E3 = scoreCriterion(
    "E3",
    2,
    has(blob, "async ") && has(blob, "await ") ? 2 : 0,
    has(blob, "async ") ? ["async/await used"] : ["Little async/await usage found"]
  );

  results.E4 = scoreCriterion(
    "E4",
    2,
    1,
    ["Readability/DRY requires human review — default partial credit"],
    "needs_review"
  );

  const hardcodedCreds =
    /AKIA[0-9A-Z]{16}/.test(blob) ||
    /aws_secret_access_key\s*[:=]\s*['\"][^'\"]+['\"]/i.test(blob) ||
    /secretAccessKey:\s*['\"][^l][^'\"]+['\"]/i.test(blob);
  // allow secretAccessKey: "local"
  results.E5 = scoreCriterion(
    "E5",
    1,
    hardcodedCreds ? 0 : has(blob, "process.env") || has(blob, ".env.example") ? 1 : 0,
    hardcodedCreds
      ? ["Possible hardcoded credentials — FAIL"]
      : ["No obvious hardcoded cloud credentials"]
  );
  if (hardcodedCreds) {
    penalties.push({ id: "P2", name: "Hardcoded credentials in source", points: -5 });
  }

  // --- B (partial static) ---
  const errorEnvelope =
    has(blob, "error") && has(blob, "message") && (has(blob, "BAD_REQUEST") || has(blob, "NOT_FOUND"));
  results.B3 = scoreCriterion(
    "B3",
    3,
    errorEnvelope ? 3 : has(blob, "badRequest") ? 2 : 0,
    errorEnvelope ? ["Consistent { error, message } style helpers found"] : ["Error envelope unclear"]
  );

  results.B4 = scoreCriterion(
    "B4",
    2,
    2,
    ["GET side-effect freedom assumed if reads use Get/Query only — confirm live"],
    "heuristic"
  );

  results.B5 = scoreCriterion(
    "B5",
    1,
    fs.existsSync(path.join(target, "openapi/openapi.yaml")) ? 1 : 0,
    ["OpenAPI file present (does not prove they updated it)"]
  );

  results.B1 = scoreCriterion(
    "B1",
    5,
    0,
    ["Requires live/OpenAPI response comparison — run with --live"],
    "needs_review"
  );
  results.B2 = scoreCriterion(
    "B2",
    4,
    0,
    ["Requires live status-code checks — run with --live"],
    "needs_review"
  );

  // --- F tests ---
  const testFiles = files.filter(
    (f) =>
      /\.(test|spec)\.(js|ts)$/i.test(f) ||
      /[\\/](__tests__|tests|test)[\\/]/i.test(f)
  );
  const hasTestScript =
    fs.existsSync(path.join(target, "package.json")) &&
    /"test"\s*:/.test(fs.readFileSync(path.join(target, "package.json"), "utf8"));

  results.F1 = scoreCriterion(
    "F1",
    4,
    testFiles.length >= 2 ? 4 : testFiles.length === 1 ? 3 : hasTestScript ? 1 : 0,
    testFiles.length
      ? [`Found ${testFiles.length} test file(s): ${testFiles.slice(0, 3).map(rel).join(", ")}`]
      : ["No automated test files found"]
  );

  const negativeTests =
    hasAny(blob, ["404", "400", "409", "insufficient", "badRequest", "notFound"]) &&
    testFiles.length > 0;
  results.F2 = scoreCriterion(
    "F2",
    3,
    negativeTests ? 3 : testFiles.length ? 1 : 0,
    negativeTests ? ["Negative-case signals in tests"] : ["No clear negative-case tests"]
  );

  const hasReadme = fs.existsSync(path.join(target, "README.md"));
  const hasNotes = fs.existsSync(path.join(target, "NOTES.md"));
  results.F3 = scoreCriterion(
    "F3",
    2,
    hasReadme && hasNotes ? 2 : hasReadme ? 2 : 0,
    hasReadme ? ["README present"] : ["No README"]
  );

  results.F4 = scoreCriterion(
    "F4",
    1,
    testFiles.length && hasAny(blob, ["transfer", "withdraw", "deposit"]) ? 1 : 0,
    ["Stretch test signals"]
  );

  // --- G bonus ---
  results.G1 = scoreCriterion(
    "G1",
    3,
    hasAny(blob, ["Idempotency-Key", "idempotency", "IdempotencyKey"]) ? 3 : 0,
    ["Idempotency signals"]
  );
  results.G2 = scoreCriterion(
    "G2",
    2,
    hasAny(blob, ["requestId", "correlationId", "x-ray", "structured log", "pino", "winston"])
      ? 2
      : 0,
    ["Structured logging / request id signals"]
  );
  results.G3 = scoreCriterion(
    "G3",
    2,
    hasAny(blob, ["ExclusiveStartKey", "LastEvaluatedKey", "nextToken", "pagination", "limit"])
      ? 2
      : 0,
    ["Pagination signals"]
  );
  results.G4 = scoreCriterion(
    "G4",
    2,
    hasAny(blob, ["roundMoney", "cents", "decimal.js", "dinero", "* 100"]) ? 2 : 0,
    ["Safe money handling signals"]
  );
  results.G5 = scoreCriterion(
    "G5",
    2,
    hasAny(blob, ["x-api-key", "apiKey", "Authorization", "authorizer"]) && signals.middleware
      ? 2
      : hasAny(blob, ["x-api-key", "apiKey"])
        ? 1
        : 0,
    ["Auth / API key signals"]
  );
  const usesTransactWrite =
    has(blob, "TransactWriteCommand") ||
    /new\s+TransactWrite/.test(blob) ||
    /TransactWriteItemsCommand/.test(blob);
  results.G6 = scoreCriterion(
    "G6",
    3,
    usesTransactWrite ? 3 : 0,
    usesTransactWrite
      ? ["TransactWrite command usage detected"]
      : ["No TransactWrite command usage (comments alone do not count)"]
  );
  results.G7 = scoreCriterion(
    "G7",
    2,
    hasNotes ? 2 : 0,
    hasNotes ? ["NOTES.md present"] : ["No NOTES.md"]
  );
  results.G8 = scoreCriterion(
    "G8",
    2,
    hasAny(blob, ["typescript", ".eslintrc", "eslint", "github/workflows"]) ||
      dirExists(target, ".github/workflows")
      ? 2
      : 0,
    ["TS/lint/CI signals"]
  );

  // Functional A* left for live or marked needs_review
  for (const id of ["A1", "A2", "A3", "A4", "A5", "A6"]) {
    if (!results[id]) {
      const max = { A1: 6, A2: 6, A3: 5, A4: 5, A5: 4, A6: 4 }[id];
      results[id] = scoreCriterion(
        id,
        max,
        0,
        ["Functional check pending — use --live against a running submission"],
        "needs_review"
      );
    }
  }

  // Stub detection — if handlers still return 501, flag hard
  const stillStub =
    has(blob, "NOT_IMPLEMENTED") ||
    has(blob, "notImplemented(") ||
    has(blob, "501");
  if (stillStub && has(blob, "Implement POST /customers")) {
    penalties.push({
      id: "STUBS",
      name: "Stock 501 stubs still present in handlers",
      note: "Likely incomplete submission",
    });
  }

  return { results, penalties, signals };
}

async function request(base, method, urlPath, body) {
  const options = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body !== undefined) options.body = JSON.stringify(body);
  const res = await fetch(`${base}${urlPath}`, options);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { _raw: text };
  }
  return { status: res.status, json, text };
}

async function analyzeLive(base, results) {
  const evidence = [];
  let reachable = false;

  try {
    const health = await request(base, "GET", "/customers/cust_001");
    reachable = true;
    evidence.push(`API reachable at ${base} (GET cust_001 → ${health.status})`);
  } catch (err) {
    evidence.push(`API not reachable at ${base}: ${err.message}`);
    return { results, liveEvidence: evidence, reachable: false };
  }

  // A1
  {
    const bad = await request(base, "POST", "/customers", { fullName: "No Email" });
    const created = await request(base, "POST", "/customers", {
      fullName: "Grade Bot",
      email: `grade-${Date.now()}@example.com`,
    });
    const get = await request(base, "GET", "/customers/cust_001");
    let score = 0;
    const notes = [];
    if (get.status === 200 && get.json?.customerId === "cust_001") {
      score += 3;
      notes.push("GET seeded customer OK");
    }
    if (created.status === 201 && created.json?.customerId) {
      score += 3;
      notes.push("POST customer → 201");
    } else if (created.status === 200 && created.json?.customerId) {
      score += 1;
      notes.push("POST customer returned 200 (should be 201)");
    }
    results.A1 = scoreCriterion("A1", 6, score, notes, "live");

    // A4 partial from bad create
    let a4 = 0;
    const a4notes = [];
    if (bad.status === 400) {
      a4 += 2;
      a4notes.push("POST customer missing email → 400");
    }
    const missing = await request(base, "GET", "/customers/does_not_exist");
    if (missing.status === 404) {
      a4 += 2;
      a4notes.push("GET missing customer → 404");
    }
    if (missing.json?.error && missing.json?.message) {
      a4 += 1;
      a4notes.push("404 error envelope OK");
      results.B3 = scoreCriterion("B3", 3, 3, ["Live error envelope has error+message"], "live");
    }
    results.A4 = scoreCriterion("A4", 5, a4, a4notes, "live");
  }

  // A2 / A3
  {
    const listed = await request(base, "GET", "/customers/cust_001/accounts");
    const account = await request(base, "GET", "/accounts/acct_001");
    const createdAcct = await request(base, "POST", "/customers/cust_001/accounts", {
      type: "CHECKING",
      currency: "CAD",
      initialBalance: 5,
    });

    let a2 = 0;
    const a2n = [];
    if (account.status === 200 && typeof account.json?.balance === "number") {
      a2 += 3;
      a2n.push("GET account with balance OK");
    }
    if (createdAcct.status === 201 && createdAcct.json?.accountId) {
      a2 += 3;
      a2n.push("POST account → 201");
    } else if (createdAcct.status === 200 && createdAcct.json?.accountId) {
      a2 += 1;
      a2n.push("POST account returned 200 (should be 201)");
    }
    results.A2 = scoreCriterion("A2", 6, a2, a2n, "live");

    let a3 = 0;
    const a3n = [];
    if (listed.status === 200 && Array.isArray(listed.json?.items)) {
      a3 += listed.json.items.length >= 1 ? 5 : 3;
      a3n.push(`List accounts returned items[${listed.json.items.length}]`);
    }
    results.A3 = scoreCriterion("A3", 5, a3, a3n, "live");

    // B1 rough: required fields on customer/account
    let b1 = 0;
    const b1n = [];
    if (account.json?.accountId && account.json?.customerId && account.json?.currency != null) {
      b1 += 3;
      b1n.push("Account payload has core OpenAPI fields");
    }
    if (listed.json && Object.prototype.hasOwnProperty.call(listed.json, "items")) {
      b1 += 2;
      b1n.push("List uses { items } envelope");
    }
    results.B1 = scoreCriterion("B1", 5, b1, b1n, "live");

    // B2 status codes sampled
    let b2 = 0;
    const b2n = [];
    if (createdAcct.status === 201 || results.A1.score >= 5) {
      b2 += 2;
      b2n.push("Create uses 201 (or customer create did)");
    }
    if ((await request(base, "GET", "/accounts/missing")).status === 404) {
      b2 += 2;
      b2n.push("Missing resource → 404");
    }
    results.B2 = scoreCriterion("B2", 4, b2, b2n, "live");
  }

  // A5 / A6 stretch
  {
    const before = await request(base, "GET", "/accounts/acct_001");
    const deposit = await request(base, "POST", "/accounts/acct_001/deposits", {
      amount: 1,
      currency: "CAD",
    });
    const withdraw = await request(base, "POST", "/accounts/acct_001/withdrawals", {
      amount: 1,
      currency: "CAD",
    });
    const insufficient = await request(base, "POST", "/accounts/acct_001/withdrawals", {
      amount: 999999,
      currency: "CAD",
    });

    let a5 = 0;
    const a5n = [];
    if (deposit.status === 200) {
      a5 += 1;
      a5n.push("deposit OK");
    }
    if (withdraw.status === 200) {
      a5 += 1;
      a5n.push("withdraw OK");
    }
    if (insufficient.status === 409) {
      a5 += 2;
      a5n.push("insufficient funds → 409");
    } else if (deposit.status === 501 || withdraw.status === 501) {
      a5n.push("deposit/withdraw not implemented (501)");
    }
    results.A5 = scoreCriterion("A5", 4, a5, a5n, "live");

    const transfer = await request(base, "POST", "/transfers", {
      fromAccountId: "acct_001",
      toAccountId: "acct_002",
      amount: 1,
      currency: "CAD",
    });
    let a6 = 0;
    const a6n = [];
    if (
      transfer.status === 200 &&
      transfer.json?.fromAccount &&
      transfer.json?.toAccount
    ) {
      a6 = 4;
      a6n.push("transfer OK with from/to accounts");
    } else if (transfer.status === 501) {
      a6n.push("transfer not implemented (501)");
    } else {
      a6n.push(`transfer status ${transfer.status}`);
    }
    results.A6 = scoreCriterion("A6", 4, a6, a6n, "live");

    if (before.status === 200 && deposit.status === 200 && typeof before.json?.balance !== "number") {
      // noop
    }
  }

  return { results, liveEvidence: evidence, reachable: true };
}

function sumCategory(schemaCategory, results) {
  let score = 0;
  let max = 0;
  const lines = [];
  for (const c of schemaCategory.criteria) {
    const r = results[c.id] || {
      id: c.id,
      maxPoints: c.maxPoints,
      score: 0,
      evidence: ["not evaluated"],
      confidence: "needs_review",
    };
    score += r.score;
    max += c.maxPoints;
    lines.push(r);
  }
  if (schemaCategory.isBonus) {
    score = Math.min(15, score);
    max = 15;
  }
  return { id: schemaCategory.id, name: schemaCategory.name, score, max, criteria: lines };
}

function recommendation(schema, total) {
  const sorted = [...schema.recommendations].sort((a, b) => b.minTotal - a.minTotal);
  return sorted.find((r) => total >= r.minTotal)?.recommendation || "no";
}

function bandFor(schema, total) {
  return (
    schema.scoring.bands.find((b) => total >= b.min && total <= b.max) ||
    schema.scoring.bands[schema.scoring.bands.length - 1]
  );
}

function printReport(report) {
  console.log("\n========== DRAFT GRADE REPORT ==========\n");
  console.log(`Target:  ${report.target}`);
  console.log(`Track:   ${report.track}`);
  console.log(`Live:    ${report.live ? "yes" : "no (static only)"}`);
  if (report.liveEvidence?.length) {
    for (const e of report.liveEvidence) console.log(`  · ${e}`);
  }
  console.log("\nArchitecture signals:");
  for (const [k, v] of Object.entries(report.signals || {})) {
    console.log(`  ${v ? "✓" : "·"} ${k}`);
  }

  console.log("\nCategory scores:");
  for (const cat of report.categories) {
    console.log(`  ${cat.id} ${cat.name}: ${cat.score}/${cat.max}`);
    for (const c of cat.criteria) {
      const mark =
        c.confidence === "needs_review" ? "?" : c.confidence === "heuristic" ? "~" : " ";
      console.log(
        `    ${mark} ${c.id} ${c.score}/${c.maxPoints}  ${(c.evidence || []).join("; ")}`
      );
    }
  }

  if (report.penalties?.length) {
    console.log("\nPenalties / flags:");
    for (const p of report.penalties) {
      console.log(`  ! ${p.id}: ${p.name}${p.note ? ` (${p.note})` : ""}`);
    }
  }

  console.log("\n----------------------------------------");
  console.log(`Base:            ${report.baseScore}/100`);
  console.log(`Bonus:           ${report.bonusScore}/15`);
  console.log(`Draft total:     ${report.total}/115`);
  console.log(`Band:            ${report.band.id} — ${report.band.label}`);
  console.log(`Recommendation:  ${report.recommendation}`);
  console.log(`Pass floor (${report.track}): ${report.passFloor} → ${report.meetsFloor ? "MEETS" : "BELOW"}`);
  console.log("\nLegend: ' ' auto/live   '~' heuristic   '?' needs human review");
  console.log("This is a DRAFT. Confirm heuristic/? rows before final ranking.\n");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(`Usage: node graders/grade.js [submissionDir] [--live] [--track junior|mid|senior] [--base url] [--out report.json]`);
    process.exit(0);
  }

  const schema = loadSchema();
  const target = args.target;
  if (!fs.existsSync(target)) {
    console.error(`Submission path not found: ${target}`);
    process.exit(1);
  }

  const corpus = collectCorpus(target);
  const { results, penalties, signals } = analyzeStatic(target, corpus);

  let liveEvidence = [];
  if (args.live) {
    const live = await analyzeLive(args.base, results);
    liveEvidence = live.liveEvidence;
    if (!live.reachable) {
      penalties.push({
        id: "P5",
        name: "API not reachable for live checks",
        note: `Tried ${args.base}`,
      });
    }
  }

  const categories = schema.categories.map((cat) => sumCategory(cat, results));
  const baseCats = categories.filter((c) => c.id !== "G");
  const bonusCat = categories.find((c) => c.id === "G");
  let baseScore = baseCats.reduce((s, c) => s + c.score, 0);
  let bonusScore = bonusCat ? bonusCat.score : 0;

  // Flat credential penalty
  const cred = penalties.find((p) => p.id === "P2");
  if (cred) baseScore = Math.max(0, baseScore - 5);

  let total = baseScore + bonusScore;
  if (penalties.some((p) => p.id === "P5") && args.live) {
    // Don't hard-cap solely because grader machine didn't start their server;
    // only note it. Cap if static also shows stubs unfinished AND live failed.
  }

  const passFloor = schema.scoring.passFloors[args.track] ?? 70;
  const report = {
    version: schema.version,
    generatedAt: new Date().toISOString(),
    target,
    track: args.track,
    live: args.live,
    liveEvidence,
    signals,
    penalties,
    categories,
    baseScore,
    bonusScore,
    total,
    band: bandFor(schema, Math.min(100, baseScore + Math.min(bonusScore, 15))),
    recommendation: recommendation(schema, total),
    passFloor,
    meetsFloor: baseScore >= passFloor,
    disclaimer:
      "Draft score from static heuristics and optional live HTTP checks. Human review required for architecture quality and edge cases.",
  };

  // Band uses total including bonus but label table is on 0-100 feel — use total capped display
  report.band = bandFor(schema, Math.min(100, total));

  printReport(report);

  if (args.out) {
    const outPath = path.resolve(args.out);
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    console.log(`Wrote JSON report: ${outPath}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
