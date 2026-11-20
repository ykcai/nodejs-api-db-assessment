"use strict";

const { AppError } = require("../lib/errors");
const { json, serverError } = require("../lib/response");

/**
 * Map thrown AppError to API Gateway responses; log unexpected errors.
 */
function withErrorHandler(handler) {
  return async (event, context) => {
    try {
      return await handler(event, context);
    } catch (err) {
      if (err instanceof AppError || err?.name === "AppError") {
        return json(err.statusCode, {
          error: err.error,
          message: err.message,
        });
      }

      console.error(
        JSON.stringify({
          level: "error",
          msg: "unhandled",
          requestId: event?.requestId,
          error: err?.message,
          name: err?.name,
        })
      );
      return serverError();
    }
  };
}

module.exports = {
  withErrorHandler,
};
