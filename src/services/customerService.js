"use strict";

const { v4: uuidv4 } = require("uuid");
const customerRepository = require("../repositories/customerRepository");
const { badRequest, notFound } = require("../lib/errors");
const { isNonEmptyString, isValidEmail } = require("../lib/validation");

async function createCustomer({ fullName, email }) {
  if (!isNonEmptyString(fullName)) {
    throw badRequest("fullName is required");
  }
  if (!isValidEmail(email)) {
    throw badRequest("email must be a valid email address");
  }

  const customer = {
    customerId: `cust_${uuidv4()}`,
    fullName: fullName.trim(),
    email: email.trim().toLowerCase(),
    status: "ACTIVE",
    createdAt: new Date().toISOString(),
  };

  return customerRepository.create(customer);
}

async function getCustomer(customerId) {
  if (!customerId) {
    throw badRequest("customerId is required");
  }
  const customer = await customerRepository.getById(customerId);
  if (!customer) {
    throw notFound(`Customer not found: ${customerId}`);
  }
  return customer;
}

module.exports = {
  createCustomer,
  getCustomer,
};
