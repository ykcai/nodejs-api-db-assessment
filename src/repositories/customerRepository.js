"use strict";

const { GetCommand, PutCommand } = require("@aws-sdk/lib-dynamodb");
const { docClient, TABLES } = require("../lib/dynamodb");

async function getById(customerId) {
  const result = await docClient.send(
    new GetCommand({
      TableName: TABLES.customers,
      Key: { customerId },
    })
  );
  return result.Item || null;
}

async function create(customer) {
  await docClient.send(
    new PutCommand({
      TableName: TABLES.customers,
      Item: customer,
    })
  );
  return customer;
}

module.exports = {
  getById,
  create,
};
