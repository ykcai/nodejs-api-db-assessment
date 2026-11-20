"use strict";

const { badRequest } = require("../lib/errors");

/**
 * Optional API-key gate (API Gateway authorizer sketch).
 * When REQUIRE_API_KEY=true, requests must send header x-api-key matching API_KEY.
 * Local default: not required (so smoke/grade keep working without headers).
 */
function withApiKey(handler) {
  return async (event, context) => {
    const required = process.env.REQUIRE_API_KEY === "true";
    if (!required) {
      return handler(event, context);
    }

    const expected = process.env.API_KEY || "local-dev-key";
    const provided =
      event.headers?.["x-api-key"] || event.headers?.["X-Api-Key"];

    if (!provided || provided !== expected) {
      throw badRequest("Missing or invalid x-api-key header");
    }

    return handler(event, context);
  };
}

module.exports = {
  withApiKey,
};
