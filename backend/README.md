# Courses Center Backend

NestJS API for the Courses Center platform.

## Setup

1. Copy `.env.example` to `.env` and fill in PostgreSQL, JWT, and Cloudinary values.
2. Install dependencies with `npm install`.
3. Generate Prisma Client and apply migrations:

```bash
npm run db:generate
npx prisma migrate deploy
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
While the legacy Express server is retained for the cutover checkpoint, it can be started separately with `npm run dev:express`.

## Validation

```bash
npm test
npm run build
```

## Integration tests

Integration tests cover login, enrollment, platform payment submission, admin verification, payout dispute/confirmation, full refund, and protected lesson access.
They require a separate PostgreSQL database so production data is never modified:

```powershell
$env:TEST_DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/courses_center_test?schema=public"
$env:TEST_DIRECT_URL="postgresql://USER:PASSWORD@HOST:5432/courses_center_test?schema=public"
$env:DATABASE_URL=$env:TEST_DATABASE_URL
$env:DIRECT_URL=$env:TEST_DIRECT_URL
npx prisma migrate deploy
Remove-Item Env:DATABASE_URL
Remove-Item Env:DIRECT_URL
npm run test:integration
```

The test runner loads `backend/.env` and reads `TEST_DATABASE_URL`. For migrations, temporarily map the test URLs to Prisma's `DATABASE_URL` and `DIRECT_URL`, then remove those overrides before running tests so the test safety check can compare against the normal app database URL. Never point the test variables at production or development. The integration test refuses an exact match between `TEST_DATABASE_URL` and `DATABASE_URL`.

Full refunds are manual in this MVP: an admin sends the refund outside the app first, then records the bank/payment reference and reason. The app atomically marks the payment `REFUNDED`, cancels course access, records the refund, and reverses the trainer's net earnings. If the trainer was already paid, the trainer balance can become negative and is deducted from later earnings. The cancelled enrollment can be reused for a later new purchase; lesson progress is reset while old payment/refund records remain in payment history.

Authentication uses an HttpOnly `accessToken` cookie. The frontend must use requests with credentials enabled and the backend CORS origin must match `FRONTEND_URL`.

Admins can invite another administrator from **Admin > Manage Users**. The invitation link expires after 24 hours; the recipient sets their name and password before the account is created or an existing `USER` account is promoted. Configure `RESEND_API_KEY` and `EMAIL_FROM` to send invitation, email verification, and password reset messages. Production startup requires a Resend API key and a sender address other than the Resend onboarding default. If email delivery is not configured or the provider rejects a message, the request fails explicitly; sensitive invitation links, reset URLs, and verification codes are never written to logs. Set up Resend in development too if testing these email flows.

All course prices, payments, commissions, refunds, and trainer payouts are denominated in Egyptian pounds (EGP). Existing course prices are confirmed as EGP; the database stores decimals without per-record currency codes, so no currency conversion is performed.

Before production launch, follow the [production operations runbook](docs/production-runbook.md) for release checks, payment reconciliation, backups/restores, monitoring, and unresolved business decisions.
