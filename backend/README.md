# Courses Center Backend

NestJS API for the Courses Center platform.

## Setup

1. Copy `.env.example` to `.env`, keep `NODE_ENV=development` for local work, and fill in PostgreSQL, JWT, and Cloudinary values.
2. Install dependencies with `npm install`.
3. Generate Prisma Client and apply migrations:

```bash
npm run db:generate
npm run db:migrate:dev
```

4. Seed the initial admin and categories when needed:

```bash
npm run db:seed-admin
npm run db:seed-categories
```

## Development

```bash
npm run dev
```

The NestJS API runs on `http://localhost:4000` by default. Health check: `GET /health`; readiness check: `GET /ready`.

## Validation

```bash
npm test
npm run build
```

## Integration tests

Integration tests cover login, enrollment, platform payment submission, admin verification, payout dispute/confirmation, full refund, and protected lesson access.
They are destructive: the flow creates and deletes fixture records and temporarily changes global platform settings. Provision a separate disposable PostgreSQL database on a local loopback host (for example, `localhost`) and apply the Prisma migrations to that database before running the test. Do not use production or shared Supabase credentials; the guard rejects hosted test targets, but a database name or URL cannot prove that a target is disposable.

Local loopback URLs do not prove that the actual PostgreSQL server is local. SSH tunnels, TCP proxies, port forwarding, and similar mechanisms must never point to production or shared databases. Verify the actual destination before enabling destructive tests; the loopback-only restriction is defense in depth, not proof that a database is disposable.

The test requires these explicit settings:

- `ALLOW_DESTRUCTIVE_TEST_DATABASE=true`
- `TEST_DATABASE_DISPOSABLE_CONFIRMATION=I_CONFIRM_THIS_DATABASE_IS_DISPOSABLE` after you have personally verified the target is disposable
- `TEST_DATABASE_NAME`, matching a database name that clearly includes `test`
- `TEST_DATABASE_URL` and `TEST_DIRECT_URL`, both pointing to the same local test database
- `DATABASE_URL`, identifying the application's configured database so the guard can reject a matching target

Keep the application's `DATABASE_URL` intact when running the integration test. Apply migrations in a separate shell session where Prisma's `DATABASE_URL` and `DIRECT_URL` are temporarily set to the disposable test database; close that session and run the test from a fresh shell with the normal application configuration. The test runner loads `backend/.env`. If any setting is missing, ambiguous, hosted, or points to the same database, the test fails before initializing Prisma.

The integration test command requires `NODE_ENV` to be exactly `test`. In PowerShell, set it in the shell that runs the test:

```powershell
$env:NODE_ENV = "test"
npm run test:integration:disposable-db
```

The isolated `npm test` runner sets `NODE_ENV=test` for its own child processes.

Full refunds are manual in this MVP: an admin sends the refund outside the app first, then records the bank/payment reference and reason. The app atomically marks the payment `REFUNDED`, cancels course access, records the refund, and reverses the trainer's net earnings. If the trainer was already paid, the trainer balance can become negative and is deducted from later earnings. The cancelled enrollment can be reused for a later new purchase; lesson progress is reset while old payment/refund records remain in payment history.

Authentication uses an HttpOnly `accessToken` cookie. The frontend must use requests with credentials enabled and the backend CORS origin must match `FRONTEND_URL`.

Admins can invite another administrator from **Admin > Manage Users**. The invitation link expires after 24 hours; the recipient sets their name and password before the account is created or an existing `USER` account is promoted.

Email verification is configurable through `REQUIRE_EMAIL_VERIFICATION`. Its default is `true`. Set `REQUIRE_EMAIL_VERIFICATION=false` to allow registration and login without an email-verification step; when disabled, users remain `emailVerified=false` and no verification code or verification email is sent during registration.

Resend configuration remains separate from account activation: password reset and Admin invitation emails still require a working `RESEND_API_KEY` and verified `EMAIL_FROM` address even when verification is disabled. In Production, verification mode requires `RESEND_API_KEY`; when a key is configured, `EMAIL_FROM` must not use `@resend.dev`. Missing or rejected email delivery returns explicit application errors, and Admin invitations are revoked if delivery fails. Sensitive invitation links, reset URLs, and verification codes are never written to logs.

All course prices, payments, commissions, refunds, and trainer payouts are denominated in Egyptian pounds (EGP). Existing course prices are confirmed as EGP; the database stores decimals without per-record currency codes, so no currency conversion is performed.

Before production launch, follow the [production operations runbook](docs/production-runbook.md) for release checks, payment reconciliation, backups/restores, monitoring, and unresolved business decisions.
