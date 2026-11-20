# Reference solution notes

## Architecture

Handlers are thin HTTP adapters. Business rules live in `src/services/`; DynamoDB access is isolated in `src/repositories/`. Cross-cutting concerns use a middleware pipeline (`withRequestId` → `withApiKey` → `withErrorHandler`).

This mirrors common Lambda style: **Handler (controller) → Service → Repository**.

## Money movement consistency

Transfers debit then credit with `ConditionExpression` on `balance` + `status=OPEN`. If the credit fails, we attempt to roll the debit back. That is easier to read for an assessment than `TransactWriteItems`, but a production service should prefer a transactional write (or a ledger + outbox) to avoid reconciliation edge cases.

## Idempotency

`POST /transfers` accepts an `Idempotency-Key` header. The reference store is **in-process** (fine for `serverless-offline` single process). In AWS, persist keys in DynamoDB with a conditional `Put` and TTL so concurrent Lambdas cannot double-apply.

## Optional API key

Set `REQUIRE_API_KEY=true` and `API_KEY=...` to enforce `x-api-key` (sketch of an API Gateway authorizer). Default local runs leave this off so smoke/grade keep working.

## Pagination

`GET /customers/{id}/accounts?limit=N` passes a Query `Limit` and may return `nextToken` when DynamoDB returns `LastEvaluatedKey`.
