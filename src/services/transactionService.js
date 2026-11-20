"use strict";

const accountRepository = require("../repositories/accountRepository");
const { badRequest, notFound, conflict } = require("../lib/errors");
const { isValidCurrency, isFiniteNumber, roundMoney } = require("../lib/validation");
const idempotency = require("../lib/idempotency");

function validateAmount({ amount, currency }) {
  if (!isFiniteNumber(amount) || amount <= 0) {
    throw badRequest("amount must be a number greater than 0");
  }
  if (!isValidCurrency(currency)) {
    throw badRequest("currency must be CAD or USD");
  }
}

async function requireOpenAccount(accountId) {
  const account = await accountRepository.getById(accountId);
  if (!account) {
    throw notFound(`Account not found: ${accountId}`);
  }
  if (account.status !== "OPEN") {
    throw conflict("Account is not open");
  }
  return account;
}

async function deposit(accountId, { amount, currency }) {
  if (!accountId) throw badRequest("accountId is required");
  validateAmount({ amount, currency });

  const account = await requireOpenAccount(accountId);
  if (account.currency !== currency) {
    throw badRequest(`currency must match account currency (${account.currency})`);
  }

  const credit = roundMoney(amount);
  const newBalance = roundMoney(account.balance + credit);
  try {
    return await accountRepository.setBalance(
      accountId,
      account.balance,
      newBalance
    );
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      throw conflict("Account balance changed; retry the deposit");
    }
    throw err;
  }
}

async function withdraw(accountId, { amount, currency }) {
  if (!accountId) throw badRequest("accountId is required");
  validateAmount({ amount, currency });

  const account = await requireOpenAccount(accountId);
  if (account.currency !== currency) {
    throw badRequest(`currency must match account currency (${account.currency})`);
  }
  const debit = roundMoney(amount);
  if (account.balance < debit) {
    throw conflict("Insufficient funds");
  }

  const newBalance = roundMoney(account.balance - debit);
  try {
    return await accountRepository.setBalance(
      accountId,
      account.balance,
      newBalance
    );
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      throw conflict("Account balance changed or insufficient funds; retry");
    }
    throw err;
  }
}

/**
 * Transfer funds with conditional balance updates + best-effort rollback.
 * Supports Idempotency-Key via in-process store (see NOTES.md for DynamoDB approach).
 */
async function transfer(payload, { idempotencyKey } = {}) {
  const { fromAccountId, toAccountId, amount, currency } = payload;

  if (!fromAccountId || !toAccountId) {
    throw badRequest("fromAccountId and toAccountId are required");
  }
  if (fromAccountId === toAccountId) {
    throw badRequest("fromAccountId and toAccountId must be different");
  }
  validateAmount({ amount, currency });

  if (idempotencyKey) {
    const existing = idempotency.assertCompatible(idempotencyKey, payload);
    if (existing instanceof Error) throw existing;
    if (existing) return existing;
  }

  const transferAmount = roundMoney(amount);
  const [fromAccount, toAccount] = await Promise.all([
    accountRepository.getById(fromAccountId),
    accountRepository.getById(toAccountId),
  ]);

  if (!fromAccount) throw notFound(`Account not found: ${fromAccountId}`);
  if (!toAccount) throw notFound(`Account not found: ${toAccountId}`);
  if (fromAccount.status !== "OPEN" || toAccount.status !== "OPEN") {
    throw conflict("Both accounts must be OPEN");
  }
  if (fromAccount.currency !== currency || toAccount.currency !== currency) {
    throw badRequest("currency must match both account currencies");
  }
  if (fromAccount.currency !== toAccount.currency) {
    throw badRequest("accounts must share the same currency");
  }
  if (fromAccount.balance < transferAmount) {
    throw conflict("Insufficient funds");
  }

  const fromNew = roundMoney(fromAccount.balance - transferAmount);
  const toNew = roundMoney(toAccount.balance + transferAmount);

  let updatedFrom;
  try {
    updatedFrom = await accountRepository.setBalance(
      fromAccountId,
      fromAccount.balance,
      fromNew
    );
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      throw conflict("Source account changed; retry the transfer");
    }
    throw err;
  }

  let updatedTo;
  try {
    updatedTo = await accountRepository.setBalance(
      toAccountId,
      toAccount.balance,
      toNew
    );
  } catch (err) {
    try {
      await accountRepository.setBalance(fromAccountId, fromNew, fromAccount.balance);
    } catch (rollbackErr) {
      console.error("transfer rollback failed", rollbackErr);
      const fatal = new Error(
        "Transfer partially applied; manual reconciliation may be required"
      );
      fatal.name = "AppError";
      fatal.statusCode = 500;
      fatal.error = "INTERNAL_SERVER_ERROR";
      throw fatal;
    }
    if (err.name === "ConditionalCheckFailedException") {
      throw conflict("Destination account changed; transfer rolled back");
    }
    throw err;
  }

  const result = { fromAccount: updatedFrom, toAccount: updatedTo };
  if (idempotencyKey) {
    idempotency.put(idempotencyKey, idempotency.fingerprint(payload), result);
  }
  return result;
}

module.exports = {
  deposit,
  withdraw,
  transfer,
};
