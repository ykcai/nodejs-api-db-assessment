"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  isValidEmail,
  isValidAccountType,
  isValidCurrency,
  isFiniteNumber,
  roundMoney,
} = require("../src/lib/validation");

describe("validation", () => {
  it("accepts valid emails", () => {
    assert.equal(isValidEmail("ada@example.com"), true);
  });

  it("rejects missing or invalid emails (negative)", () => {
    assert.equal(isValidEmail(""), false);
    assert.equal(isValidEmail("not-an-email"), false);
    assert.equal(isValidEmail(null), false);
  });

  it("validates account type and currency enums", () => {
    assert.equal(isValidAccountType("CHECKING"), true);
    assert.equal(isValidAccountType("CRYPTO"), false);
    assert.equal(isValidCurrency("CAD"), true);
    assert.equal(isValidCurrency("EUR"), false);
  });

  it("rounds money to cents", () => {
    assert.equal(roundMoney(10.006), 10.01);
    assert.equal(isFiniteNumber(1), true);
    assert.equal(isFiniteNumber(NaN), false);
  });
});
