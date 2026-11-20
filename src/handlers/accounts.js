"use strict";

const { withHttpPipeline } = require("../middleware");
const accountService = require("../services/accountService");
const { created, ok, parseJsonBody } = require("../lib/response");

async function createHandler(event) {
  const customerId = event.pathParameters?.customerId;
  const parsed = parseJsonBody(event);
  if (!parsed.ok) {
    return parsed.response;
  }

  const account = await accountService.createAccount(customerId, parsed.data);
  return created(account);
}

async function listHandler(event) {
  const customerId = event.pathParameters?.customerId;
  const limit = event.queryStringParameters?.limit;
  const result = await accountService.listAccounts(customerId, { limit });
  return ok(result);
}

async function getHandler(event) {
  const account = await accountService.getAccount(
    event.pathParameters?.accountId
  );
  return ok(account);
}

module.exports = {
  create: withHttpPipeline(createHandler),
  list: withHttpPipeline(listHandler),
  get: withHttpPipeline(getHandler),
};
