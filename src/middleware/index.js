"use strict";

const { compose } = require("./compose");
const { withRequestId } = require("./withRequestId");
const { withErrorHandler } = require("./withErrorHandler");
const { withApiKey } = require("./withApiKey");

/** Standard handler pipeline for this API. */
function withHttpPipeline(handler) {
  return compose(withRequestId, withApiKey, withErrorHandler)(handler);
}

module.exports = {
  compose,
  withRequestId,
  withErrorHandler,
  withApiKey,
  withHttpPipeline,
};
