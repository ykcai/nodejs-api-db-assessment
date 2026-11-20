"use strict";

const { describe, it, mock, beforeEach } = require("node:test");
const assert = require("node:assert/strict");

const accountRepository = require("../src/repositories/accountRepository");
const transactionService = require("../src/services/transactionService");

describe("transactionService", () => {
  beforeEach(() => {
    mock.reset();
  });

  it("withdraw rejects insufficient funds with 409 (negative)", async () => {
    mock.method(accountRepository, "getById", async () => ({
      accountId: "acct_001",
      currency: "CAD",
      balance: 10,
      status: "OPEN",
    }));

    await assert.rejects(
      () =>
        transactionService.withdraw("acct_001", {
          amount: 50,
          currency: "CAD",
        }),
      (err) => err.statusCode === 409 && /Insufficient/i.test(err.message)
    );
  });

  it("transfer moves funds between accounts", async () => {
    mock.method(accountRepository, "getById", async (id) => {
      if (id === "acct_001") {
        return {
          accountId: "acct_001",
          currency: "CAD",
          balance: 100,
          status: "OPEN",
        };
      }
      return {
        accountId: "acct_002",
        currency: "CAD",
        balance: 20,
        status: "OPEN",
      };
    });

    mock.method(accountRepository, "setBalance", async (id, _cur, next) => ({
      accountId: id,
      balance: next,
      currency: "CAD",
      status: "OPEN",
    }));

    const result = await transactionService.transfer({
      fromAccountId: "acct_001",
      toAccountId: "acct_002",
      amount: 15,
      currency: "CAD",
    });

    assert.equal(result.fromAccount.balance, 85);
    assert.equal(result.toAccount.balance, 35);
  });

  it("transfer honors Idempotency-Key for identical payload", async () => {
    let setBalanceCalls = 0;
    mock.method(accountRepository, "getById", async (id) => ({
      accountId: id,
      currency: "CAD",
      balance: id === "acct_001" ? 100 : 0,
      status: "OPEN",
    }));
    mock.method(accountRepository, "setBalance", async (id, _c, next) => {
      setBalanceCalls += 1;
      return { accountId: id, balance: next, currency: "CAD", status: "OPEN" };
    });

    const payload = {
      fromAccountId: "acct_001",
      toAccountId: "acct_002",
      amount: 5,
      currency: "CAD",
    };

    const first = await transactionService.transfer(payload, {
      idempotencyKey: "key-abc",
    });
    const second = await transactionService.transfer(payload, {
      idempotencyKey: "key-abc",
    });

    assert.deepEqual(first, second);
    assert.equal(setBalanceCalls, 2); // only first attempt writes both sides
  });
});
