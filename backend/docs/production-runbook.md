# Production Operations Runbook

## Release Checklist

- Deploy a tested commit to staging first and verify login, registration, course enrollment, payment review, trainer payout, payout confirmation, and payout dispute resolution.
- Apply migrations with `npm run db:migrate:deploy` from the backend release job. The preflight requires valid PostgreSQL `DATABASE_URL` and `DIRECT_URL` values before running `prisma migrate deploy`. Do not run `db:migrate:dev` against production.
- Keep `DATABASE_URL` and `DIRECT_URL` in the hosting provider's secret store. Use a least-privilege database role for the runtime application where the hosting/database setup permits it.
- Set `NODE_ENV=production`, a long random `JWT_SECRET`, the exact HTTPS `FRONTEND_URL`, and server-only `BACKEND_API_URL` for the Next.js proxy.
- Set `REQUIRE_EMAIL_VERIFICATION=false` to allow registration and login without verification. The default is `true`.
- When email verification is enabled, configure `RESEND_API_KEY` and a verified `EMAIL_FROM` domain. Password reset and Admin invitations also require working email delivery even if verification is disabled.
- Verify an Admin invite and password reset arrive at their intended mailbox when email delivery is enabled.
- Configure all three Cloudinary credentials: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Production startup rejects missing credentials. Videos and payment proofs use authenticated delivery and standard signed URLs; do not make assets public. Verify lesson playback and payment-proof access for the intended roles.
- Standard authenticated signed URLs have no built-in expiry. A person who obtains a URL can replay/share it indefinitely, even though the application generates fresh URLs from `videoPublicId` after authorization. Trainer-demo playback remains owner/admin-authorized at the API endpoint, but its resulting URL has the same replay limitation. Do not treat signed URLs as user-bound or time-limited secrets.
- Configure HTTPS at the edge. Confirm the access-token cookie uses `Secure`, `HttpOnly`, and the intended `SameSite` policy for the deployed frontend/API domains.
- Confirm CORS allows only the production frontend origin and credentials.
- Set a production commission rate and at least one active platform collection account before accepting payments.
- Course prices are confirmed as EGP. Keep the platform currency fixed as EGP; the app does not perform exchange-rate conversions.
- Run frontend lint/build, backend build/unit tests, and integration tests against a disposable PostgreSQL database before release.
- Verify `/health` and `/ready` after deployment. `/ready` checks database connectivity and should be used by the hosting platform's readiness probe.

## Environment and Transaction Configuration

- Use Node.js 22 LTS. The backend package declares `22.x`, and the NestJS build/start scripts run under Node.js.
- The backend build command is `npm run build`, which runs `prisma generate && tsc` before production packaging.
- The backend start command is `npm start`, which runs `node dist/nest/main.js`. The process reads `PORT` dynamically and listens on `0.0.0.0`.
- The frontend uses a same-origin `/api` rewrite. Configure server-only `BACKEND_API_URL` in the Next.js hosting environment so it points to the backend origin, not to a browser-exposed URL.
- `NODE_ENV` must be explicitly set to `development`, `test`, or `production`. For local development, copy `.env.example` to `.env` and use `NODE_ENV=development`; deployed applications must use `NODE_ENV=production`.
- `DATABASE_URL` and `JWT_SECRET` are required at runtime. Production additionally requires an HTTPS, non-localhost `FRONTEND_URL` and all three Cloudinary credentials: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`.
- `REQUIRE_EMAIL_VERIFICATION` defaults to `true`. In Production, it requires `RESEND_API_KEY` and a valid verified `EMAIL_FROM` when enabled. When set to `false`, email credentials may be absent, but password reset and Admin invitations still return explicit failures when email delivery is unavailable.
- `DIRECT_URL` is migration-only; the Nest runtime connects using `DATABASE_URL`. The `db:migrate:deploy` command validates both migration URLs without printing their values before invoking Prisma. `db:migrate:dev` is for local development only.
- The legacy `PAYMENT_*` variables in `.env.example` are not read by the application code. They are retained until deployment manifests and secret-store configuration are confirmed not to depend on them.
- Serializable payment and payout transactions retry Prisma `P2034` conflicts for at most three total attempts. Delays before retries are 25 ms and 50 ms, each with 0–24 ms jitter. Only `P2034` is retried; unique violations and other errors are not. Exhaustion returns a sanitized 503 asking the caller to retry later. Notifications and other post-commit work stay outside the transaction retry.

## Payment Operations

- Match each incoming transfer against the platform account statement. An uploaded receipt image and transaction reference are supporting evidence, not proof of settlement by themselves.
- Approve student access only after the platform account shows the funds received.
- Confirm the course price, snapshotted commission, platform share, and trainer net in payment review.
- Before recording a trainer payout, execute the transfer outside the app and retain its bank/payment reference. Recording a payout reserves the balance; it does not initiate a bank transfer.
- The trainer must confirm receipt. If the trainer disputes it, compare the platform transfer record and trainer destination details, then resolve as verified or cancel only when the transfer was returned/not sent. Add a clear resolution note.
- A cancelled payout releases the reserved trainer balance. Never cancel merely to clear a queue if money may still arrive.
- Send the full refund outside the app first. Then an admin records the refund reference and reason in payment review. The app marks the payment refunded, cancels access, records the refund, and reverses the trainer's net earnings atomically.
- If the trainer's share was already paid, the trainer balance becomes negative and is offset against future earnings. Verify this treatment is allowed by the trainer agreement and local law before production use.
- A refunded course can be purchased again; the existing cancelled enrollment is reopened with progress reset, while its original payment/refund audit records remain intact.

## Backup and Restore

Use the database provider's managed backups or a protected machine with PostgreSQL client utilities installed. Store backups encrypted, restrict access, and keep them outside the application host. Do not put database URLs/passwords in command history, source control, or logs.

Example custom-format backup:

```powershell
pg_dump --format=custom --no-owner --file="$env:BACKUP_DIR/courses-center-$(Get-Date -Format yyyyMMdd-HHmmss).dump" $env:DATABASE_URL
```

Example restore to a separate recovery database:

```powershell
pg_restore --clean --if-exists --no-owner --dbname=$env:RESTORE_DATABASE_URL "$env:BACKUP_FILE"
```

A backup is not considered verified until it has been restored into an isolated database and the restored application passes its smoke checks. Define a retention period and recovery-point/recovery-time objectives before launch. Never test restore against the production database.

## Monitoring and Incident Response

- Collect structured backend error logs and request IDs centrally; alert on sustained 5xx errors, `/ready` failures, email delivery failures, and Cloudinary upload/signing failures.
- Keep secrets and invitation/reset tokens out of logs. Treat transaction references and payout notes as financial data with restricted access.
- For a suspected fraudulent payment, leave the payment pending, verify the platform bank statement, and preserve the receipt/reference. Do not unlock the enrollment based only on a screenshot.
- For payout disputes, preserve the transfer reference and bank trace, keep the payout reserved while investigated, and document the admin's resolution.
- Record who reviewed or resolved each financial event and when. Periodically reconcile verified payments, platform commission, trainer net balances, recorded payouts, and cancelled payouts against external account statements.

## Required Business Decisions

- Confirm the platform commission rate and whether payment-provider/bank fees are deducted from the platform share or trainer share.
- Confirm payout cadence, minimum payout amount, dispute response time, and responsibility for transfer fees. MVP refunds are full refunds only; partial refunds are not implemented.
- Confirm the legal/accounting requirements for collecting funds for trainers in the operating jurisdiction. These are business/legal decisions, not application defaults.
