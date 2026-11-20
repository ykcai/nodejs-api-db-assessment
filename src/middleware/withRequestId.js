"use strict";

const { randomUUID } = require("crypto");

/**
 * Attach a request id and emit a structured start/end log line.
 */
function withRequestId(handler) {
  return async (event, context = {}) => {
    const requestId =
      event.headers?.["x-request-id"] ||
      event.headers?.["X-Request-Id"] ||
      context.awsRequestId ||
      randomUUID();

    event.requestId = requestId;

    const started = Date.now();
    console.log(
      JSON.stringify({
        level: "info",
        msg: "request.start",
        requestId,
        path: event.path || event.rawPath,
        method: event.httpMethod || event.requestContext?.http?.method,
      })
    );

    const response = await handler(event, context);
    const headers = {
      ...(response.headers || {}),
      "x-request-id": requestId,
    };

    console.log(
      JSON.stringify({
        level: "info",
        msg: "request.end",
        requestId,
        statusCode: response.statusCode,
        durationMs: Date.now() - started,
      })
    );

    return { ...response, headers };
  };
}

module.exports = {
  withRequestId,
};
