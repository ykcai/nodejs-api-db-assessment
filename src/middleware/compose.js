"use strict";

/**
 * Compose middleware around a Lambda handler (right-to-left).
 * compose(a, b)(handler) === a(b(handler))
 */
function compose(...fns) {
  return (handler) => fns.reduceRight((wrapped, fn) => fn(wrapped), handler);
}

module.exports = {
  compose,
};
