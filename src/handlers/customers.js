"use strict";

const { withHttpPipeline } = require("../middleware");
const customerService = require("../services/customerService");
const { created, ok, parseJsonBody } = require("../lib/response");

async function createHandler(event) {
  const parsed = parseJsonBody(event);
  if (!parsed.ok) {
    return parsed.response;
  }

  const customer = await customerService.createCustomer(parsed.data);
  return created(customer);
}

async function getHandler(event) {
  const customer = await customerService.getCustomer(
    event.pathParameters?.customerId
  );
  return ok(customer);
}

module.exports = {
  create: withHttpPipeline(createHandler),
  get: withHttpPipeline(getHandler),
};
