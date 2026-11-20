"use strict";

const { withHttpPipeline } = require("../middleware");
const transactionService = require("../services/transactionService");
const { ok, parseJsonBody } = require("../lib/response");

function header(event, name) {
  const headers = event.headers || {};
  const found = Object.keys(headers).find(
    (k) => k.toLowerCase() === name.toLowerCase()
  );
  return found ? headers[found] : undefined;
}

async function depositHandler(event) {
  const accountId = event.pathParameters?.accountId;
  const parsed = parseJsonBody(event);
  if (!parsed.ok) {
    return parsed.response;
  }

  const account = await transactionService.deposit(accountId, parsed.data);
  return ok(account);
}

async function withdrawHandler(event) {
  const accountId = event.pathParameters?.accountId;
  const parsed = parseJsonBody(event);
  if (!parsed.ok) {
    return parsed.response;
  }

  const account = await transactionService.withdraw(accountId, parsed.data);
  return ok(account);
}

async function transferHandler(event) {
  const parsed = parseJsonBody(event);
  if (!parsed.ok) {
    return parsed.response;
  }

  const idempotencyKey = header(event, "Idempotency-Key");
  const result = await transactionService.transfer(parsed.data, {
    idempotencyKey,
  });
  return ok(result);
}

module.exports = {
  deposit: withHttpPipeline(depositHandler),
  withdraw: withHttpPipeline(withdrawHandler),
  transfer: withHttpPipeline(transferHandler),
};
