"use strict";

const { GetCommand, PutCommand, QueryCommand, UpdateCommand } = require("@aws-sdk/lib-dynamodb");
const { docClient, TABLES } = require("../lib/dynamodb");

async function getById(accountId) {
  const result = await docClient.send(
    new GetCommand({
      TableName: TABLES.accounts,
      Key: { accountId },
    })
  );
  return result.Item || null;
}

async function create(account) {
  await docClient.send(
    new PutCommand({
      TableName: TABLES.accounts,
      Item: account,
    })
  );
  return account;
}

/**
 * Query accounts for a customer via CustomerIdIndex GSI.
 * Optional limit supports simple pagination (page size only).
 */
async function listByCustomerId(customerId, { limit } = {}) {
  const params = {
    TableName: TABLES.accounts,
    IndexName: "CustomerIdIndex",
    KeyConditionExpression: "customerId = :customerId",
    ExpressionAttributeValues: {
      ":customerId": customerId,
    },
  };
  if (limit) {
    params.Limit = limit;
  }

  const result = await docClient.send(new QueryCommand(params));
  return {
    items: result.Items || [],
    lastEvaluatedKey: result.LastEvaluatedKey || null,
  };
}

async function setBalance(accountId, currentBalance, newBalance) {
  const result = await docClient.send(
    new UpdateCommand({
      TableName: TABLES.accounts,
      Key: { accountId },
      UpdateExpression: "SET balance = :newBalance",
      ConditionExpression: "balance = :currentBalance AND #status = :open",
      ExpressionAttributeNames: {
        "#status": "status",
      },
      ExpressionAttributeValues: {
        ":newBalance": newBalance,
        ":currentBalance": currentBalance,
        ":open": "OPEN",
      },
      ReturnValues: "ALL_NEW",
    })
  );
  return result.Attributes;
}

module.exports = {
  getById,
  create,
  listByCustomerId,
  setBalance,
};
