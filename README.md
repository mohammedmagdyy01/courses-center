# Courses Center

Courses Center is a full-stack course marketplace and learning platform. It supports course discovery and enrollment, published-lesson progress tracking, manual payment review, trainer payouts and applications, and administrator course/payment management.

This repository is a full-stack monorepo with a Next.js frontend and an incremental NestJS backend.

## Main Features

### Student

- Browse published courses and view course details.
- Create an enrollment and submit payment evidence.
- View enrolled courses, payment status, lesson progress, and notifications.
- Complete published lessons and watch course progress.
- Reset passwords and, when enabled, verify an email address.
- Apply to become a trainer with a profile and teaching demo.

### Trainer

- Create and edit courses owned by the trainer.
- Set course price and discount values, subject to the 50% maximum discount.
- Create, edit, publish, and order course lessons.
- View enrolled students and course progress.
- Manage payment accounts and view balance/payout history.
- Confirm or dispute payout records.

### Admin

- Manage users and trainer accounts.
- Review and publish or unpublish courses.
- Manage categories and platform payment accounts.
- Review and verify or reject student payments.
- Record refunds and trainer payouts.
- Review or reject Trainer applications.
- Invite additional Administrators.
- View platform statistics and finance operations.

## Technology Stack

### Frontend

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS

### Backend

- Node.js
- NestJS 11
- Express 5
- Zod and class-validator/class-transformer
- Prisma 6
- PostgreSQL
- JWT authentication with HttpOnly cookies

### Integrations

- Supabase/PostgreSQL as the database provider
- Resend for transactional email
- Cloudinary for lesson video, payment proof, and Trainer demo media

## Architecture

```text
Browser
  -> Next.js frontend
     -> same-origin /api rewrite
        -> NestJS API
           -> Prisma
              -> PostgreSQL
  -> Cloudinary for media uploads and signed delivery
  -> Resend for email workflows
```

The frontend is in `frontend/`; it uses Next.js App Router pages and client-side API service modules. The backend is in `backend/`; it uses NestJS modules with controllers, services, repositories, Prisma, guards, DTO validation, and a global exception filter.

The browser API client uses same-origin `/api`. In production, Next.js rewrites `/api/:path*` to the server-only `BACKEND_API_URL` while preserving the backend `/api` route prefix.

The backend is the authorization boundary. Protected API routes use JWT authentication, account-status/password-change guards, and role guards. Frontend route proxy checks improve navigation and UX but do not replace backend authorization.

## Repository Structure

```text
frontend/
  src/app/                 Next.js App Router pages
  src/components/          Shared navigation and UI components
  src/services/            Backend API service modules
  src/lib/                 API client and URL helpers
  src/types/               Frontend TypeScript types
  src/proxy.ts             Frontend route authentication proxy
  next.config.ts           Rewrites and Next.js configuration

backend/
  src/nest/main.ts         NestJS entry point
  src/nest/app.factory.ts  CORS, middleware, validation, and bootstrap setup
  src/modules/             Feature controllers/services/repositories
  src/common/              Guards, filters, validation, and middleware
  src/infrastructure/      Prisma and external storage integrations
  prisma/schema.prisma     Prisma data model
  prisma/migrations/       Migration history
  scripts/                 Migration preflight and database seed utilities
  tests/                   Isolated and integration test suites
  docs/production-runbook.md
```

## Authentication and Authorization

- Registration and login are available through `POST /api/auth/register` and `POST /api/auth/login`.
- Login creates a JWT in an HttpOnly `accessToken` cookie.
- The cookie is Secure in Production, uses `SameSite=Lax`, a 24-hour maximum age, and no explicit Domain or custom Path.
- Bearer tokens are also accepted by the JWT guard.
- JWTs include user ID, role, and an access-token version.
- Guards verify:
  - JWT signature and expiration
  - database-backed account existence and active status
  - token-version invalidation
  - password-change requirements
  - route role requirements
- Logout increments the access-token version and clears the access cookie.
- Course publication, payment review, refunds, payout resolution, and Admin operations are restricted by role and ownership checks.
- Trainers cannot publish courses or grant unpaid course access.

## Email Verification and Email Provider

`REQUIRE_EMAIL_VERIFICATION` is configurable and defaults to `true` for backward compatibility.

- When enabled:
  - Registration creates a verification code.
  - Verification email delivery failure returns an error after account creation.
  - Login rejects unverified accounts.
  - Existing verification resend and verification endpoints remain available.
- When disabled:
  - Registration creates `emailVerified=false` but does not create or send a verification code.
  - Registration succeeds without email delivery.
  - Login allows the unverified account to authenticate.

The provider is currently Resend. Password reset, verification resend, and Admin invitation emails still depend on Resend and should not be treated as working without provider credentials.

Unknown-user password-reset requests remain enumeration-safe. Provider failures are expected to return explicit controlled errors rather than claim that email was sent.

## Cloudinary Media

Cloudinary is used for:

- Lesson video uploads and authenticated signed playback.
- Payment proof image uploads and signed delivery.
- Trainer teaching-demo uploads, replacement, cleanup, and signed playback.

Payment proofs have a 10 MB backend limit. Lesson videos and Trainer demos have 100 MB backend limits.

Cloudinary credentials are mandatory in Production for the complete MVP. The application does not make them optional, and missing credentials cause the relevant upload or signed-media operation to fail explicitly.

## Database

Prisma is configured for Supabase/PostgreSQL and uses:

- `DATABASE_URL` for runtime
- `DIRECT_URL` for direct migration/database operations

Main schema areas include:

- `User` and `UserRole`
- `PasswordResetToken`
- `EmailVerificationCode`
- `Course`, `Category`, `Lesson`, `LessonProgress`
- `Enrollment` and enrollment statuses
- `Payment`, payment status/account snapshots, proof metadata, and refunds
- `PlatformPaymentAccount`, `PlatformSettings`, and `TrainerPaymentAccount`
- `TrainerPayout` and payout confirmation/dispute state
- `TrainerApplication` plus education, work, portfolio, and demo assets
- `AdminInvitation`
- `Notification`

Migration status and whether the target database has the latest schema must be verified before production migration.

## Environment Variables

### Backend

| Variable | Local development | Production | Purpose |
|---|---|---|---|
| `NODE_ENV` | Set explicitly to `development` | Required: `production` | Selects environment behavior and Secure cookies |
| `PORT` | Optional; defaults to `4000` | Provided by the host | HTTP server listen port |
| `DATABASE_URL` | Required | Required | Prisma runtime PostgreSQL connection |
| `DIRECT_URL` | Required for migrations | Required for migrations | Direct Prisma migration connection |
| `JWT_SECRET` | Required; at least 32 characters | Required; use a strong random secret | JWT and payment-proof token signing |
| `FRONTEND_URL` | Defaults to `http://localhost:3000` | Required exact HTTPS frontend origin | CORS and email links |
| `REQUIRE_EMAIL_VERIFICATION` | Optional; defaults to `true` | Optional; set explicitly for current behavior | Controls registration/login verification requirements |
| `RESEND_API_KEY` | Optional unless email testing | Required if verification is enabled or email features are used | Resend API authorization |
| `EMAIL_FROM` | Optional; defaults to `onboarding@resend.dev` | Required as a verified sender when Resend is configured | Resend sender address |
| `CLOUDINARY_CLOUD_NAME` | Required for media features | Required | Cloudinary account |
| `CLOUDINARY_API_KEY` | Required for media features | Required | Cloudinary API credential |
| `CLOUDINARY_API_SECRET` | Required for media features | Required | Cloudinary signing credential |
| `ADMIN_NAME` | Seed script only | Seed script only | Initial Admin name |
| `ADMIN_EMAIL` | Seed script only | Seed script only | Initial Admin email |
| `ADMIN_PASSWORD` | Seed script only | Seed script only | Initial Admin password |

Integration-test-only variables:

- `TEST_DATABASE_URL`
- `TEST_DIRECT_URL`
- `TEST_DATABASE_NAME`
- `ALLOW_DESTRUCTIVE_TEST_DATABASE`
- `TEST_DATABASE_DISPOSABLE_CONFIRMATION`

The backend `.env.example` also lists legacy `PAYMENT_*` variables. They are currently not read by the application code and should not be treated as runtime requirements.

### Frontend

| Variable | Local development | Production | Purpose |
|---|---|---|---|
| `BACKEND_API_URL` | Optional locally; defaults to `http://localhost:4000` | Required | Server-only upstream backend origin for Next.js rewrites |

`BACKEND_API_URL` must not contain credentials, secrets, a query string, or a fragment. It should not be prefixed with `/api`; the rewrite adds `/api/:path*` to the backend URL.

Do not use a public `NEXT_PUBLIC_*` variable for the backend URL. The browser API client uses same-origin `/api`.

## Local Development

### Prerequisites

- Node.js 22 for the backend
- PostgreSQL or Supabase database
- npm
- Cloudinary credentials for media features
- Resend credentials only for email features

### Backend

From the repository root:

```bash
cd backend
npm install
npm run db:generate
npm run db:migrate:dev
npm run dev
```

Copy `backend/.env.example` to `backend/.env` and fill only real local values. The backend defaults to port `4000`.

### Frontend

From the repository root:

```bash
cd frontend
npm install
npm run dev
```

Copy `frontend/.env.example` to `frontend/.env.local` if overriding `BACKEND_API_URL`.

The frontend runs through the Next.js development server and rewrites `/api` to the configured backend.

### Optional seed commands

```bash
cd backend
npm run db:seed-admin
npm run db:seed-categories
```

Seed commands require corresponding environment variables and an existing database schema. They are not required for normal application startup.

## Testing and Builds

### Backend

```bash
cd backend
npm test
npm run lint
npm run build
```

`npm run build` runs:

```text
prisma generate && tsc
```

Backend unit tests and isolated suite coverage include authentication, authorization, DTO validation, payment security, courses, progress, email delivery, and Trainer applications.

The destructive integration suite requires a separately provisioned disposable local PostgreSQL database:

```bash
cd backend
npm run test:integration:disposable-db
```

This command is not safe for shared or Production databases.

### Frontend

```bash
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

The frontend production build requires a valid server-only `BACKEND_API_URL` in the build environment.

## Deployment Architecture

The intended architecture is:

- Next.js frontend on a hosting provider
- NestJS backend on a Node.js hosting provider
- PostgreSQL/Supabase
- Resend
- Cloudinary

Recommended backend commands:

```text
Root: backend
Build: npm ci --include=dev && npm run build
Start: npm start
Node: 22.x
```

The backend now binds explicitly to `0.0.0.0` and reads the dynamic `PORT` environment variable.

Recommended frontend:

```text
Root: frontend
Build: npm ci && npm run build
Start: npm start
Server-only variable: BACKEND_API_URL
```

Before deployment:

- Apply and verify Prisma migrations against the intended database.
- Configure exact HTTPS `FRONTEND_URL`.
- Configure exact CORS origin and same-origin `/api` routing.
- Configure Cloudinary and verify media playback/upload.
- Configure Resend if verification, password reset, or Admin invitations will be used.
- Verify health and readiness endpoints.
- Test login cookies, protected routes, uploads, and email workflows in the deployed environment.

Deployment is not complete merely because a build succeeds. Runtime cookie behavior, database migration state, provider credentials, and hosting upload limits require separate verification.
