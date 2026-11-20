"use strict";

const { describe, it, mock, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const customerRepository = require("../src/repositories/customerRepository");
const customerService = require("../src/services/customerService");

describe("customerService", () => {
  beforeEach(() => {
    mock.reset();
  });

  it("rejects create without email (negative)", async () => {
    mock.method(customerRepository, "create", async () => {
      throw new Error("should not persist");
    });

    await assert.rejects(
      () => customerService.createCustomer({ fullName: "No Email" }),
      (err) => err.statusCode === 400 && err.error === "BAD_REQUEST"
    );
  });

  it("rejects get for missing customer (negative)", async () => {
    mock.method(customerRepository, "getById", async () => null);

    await assert.rejects(
      () => customerService.getCustomer("missing"),
      (err) => err.statusCode === 404 && /not found/i.test(err.message)
    );
  });
});
