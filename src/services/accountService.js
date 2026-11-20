"use strict";

const { v4: uuidv4 } = require("uuid");
const customerRepository = require("../repositories/customerRepository");
const accountRepository = require("../repositories/accountRepository");
const { badRequest, notFound } = require("../lib/errors");
const {
  isValidAccountType,
  isValidCurrency,
  isFiniteNumber,
  roundMoney,
} = require("../lib/validation");

async function createAccount(customerId, { type, currency, initialBalance = 0 }) {
  if (!customerId) {
    throw badRequest("customerId is required");
  }
  if (!isValidAccountType(type)) {
    throw badRequest("type must be CHECKING or SAVINGS");
  }
  if (!isValidCurrency(currency)) {
    throw badRequest("currency must be CAD or USD");
  }
  if (!isFiniteNumber(initialBalance) || initialBalance < 0) {
    throw badRequest("initialBalance must be a number >= 0");
  }

  const customer = await customerRepository.getById(customerId);
  if (!customer) {
    throw notFound(`Customer not found: ${customerId}`);
  }

  const account = {
    accountId: `acct_${uuidv4()}`,
    customerId,
    type,
    currency,
    balance: roundMoney(initialBalance),
    status: "OPEN",
    createdAt: new Date().toISOString(),
  };

  return accountRepository.create(account);
}

async function listAccounts(customerId, { limit } = {}) {
  if (!customerId) {
    throw badRequest("customerId is required");
  }

  const customer = await customerRepository.getById(customerId);
  if (!customer) {
    throw notFound(`Customer not found: ${customerId}`);
  }

  const parsedLimit =
    limit === undefined || limit === null || limit === ""
      ? undefined
      : Number(limit);
  if (
    parsedLimit !== undefined &&
    (!Number.isInteger(parsedLimit) || parsedLimit < 1)
  ) {
    throw badRequest("limit must be a positive integer");
  }

  const result = await accountRepository.listByCustomerId(customerId, {
    limit: parsedLimit,
  });

  return {
    items: result.items,
    ...(result.lastEvaluatedKey
      ? { nextToken: Buffer.from(JSON.stringify(result.lastEvaluatedKey)).toString("base64") }
      : {}),
  };
}

async function getAccount(accountId) {
  if (!accountId) {
    throw badRequest("accountId is required");
  }
  const account = await accountRepository.getById(accountId);
  if (!account) {
    throw notFound(`Account not found: ${accountId}`);
  }
  return account;
}

module.exports = {
  createAccount,
  listAccounts,
  getAccount,
};
