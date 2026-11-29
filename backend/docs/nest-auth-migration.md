# NestJS Authentication Migration

The NestJS application exposes the migrated authentication API on its configured Nest port. The existing Express application remains operational on its own port and continues to expose the same authentication routes.

## Endpoints

| Method and path | Authentication | Success response |
|---|---|---|
| `POST /api/auth/register` | None | `201` with `{ "email": "..." }` |
| `POST /api/auth/login` | None | `200` with `{ "user": ... }`; sets the access-token cookie |
| `POST /api/auth/verify-email` | None | `200` with `{ "user": ... }`; sets the access-token cookie |
| `POST /api/auth/forgot-password` | None | `200` with a generic `{ "message": "..." }` response |
| `POST /api/auth/reset-password` | None | `200` with `{ "user": ... }` |
| `GET /api/auth/me` | Valid Bearer token or `accessToken` cookie | `200` with `{ "user": ... }` |
| `POST /api/auth/change-password` | Valid Bearer token or `accessToken` cookie | `200` with `{ "user": ... }` |
| `POST /api/auth/logout` | Valid Bearer token or `accessToken` cookie | `204`; clears the access-token cookie |

These authentication requirements match the Express route chain in [auth.routes.ts](../src/modules/auth/auth.routes.ts) and the Nest guards in [auth.controller.ts](../src/nest/modules/auth/auth.controller.ts). The PasswordChangeGuard is not applied globally or to these routes. In particular, `/api/auth/change-password` remains usable by a user whose `mustChangePassword` flag is true.

## JWT and cookie behavior

The Nest JwtAuthGuard accepts a Bearer token or the `accessToken` cookie, verifies the existing JWT configuration, and then loads the current role, active state, and `mustChangePassword` value from Prisma. Authorization state is taken from the database, not trusted from a potentially stale role claim. The request identity contains `sub`, `role`, and `mustChangePassword`; it does not contain password hashes.

Login and successful email verification set `accessToken`. Cookie options are `httpOnly`, `sameSite: "lax"`, `secure` in production, and a 24-hour `maxAge`. Logout clears the cookie. Neither controller explicitly sets a cookie `domain` or `path`; the Express adapter applies its defaults. The JWT lifetime is one day.

The `/me` response uses the existing public-user mapping: it omits `passwordHash`, and does not include the separate password-reset-token or email-verification-code relations.

## Rate limits

The existing limiter instances are applied to Nest routes in [auth.module.ts](../src/nest/modules/auth/auth.module.ts):

- Register and login share a limit of 20 requests per 15 minutes.
- Verify-email, forgot-password, and reset-password share a limit of 5 requests per hour.

The configured limiter uses its default in-memory store; it is process-local. Express and Nest run in separate processes, so their counters are independent. Multiple workers or servers also do not share counters. The Express admin-invitation acceptance route shares the Express password-reset limiter instance; Nest does not currently expose that route.

## Errors

The existing Express `errorHandler` has three parameters and is registered with `app.use`. Express recognizes error middleware by its four-parameter function signature, so errors may bypass it and reach Express's default HTML error handling. See [error-handler.ts](../src/middleware/error-handler.ts) and its registration in [app.ts](../src/app.ts).

Nest uses [HttpExceptionFilter](../src/nest/http-exception.filter.ts) to return sanitized JSON error responses. Status codes for application `AppError`s are preserved, but response formats differ from Express's default HTML handling. Nest DTO validation returns a structured 400 JSON response; this differs from the current observed Express validation response.

If the Prisma user lookup in JwtAuthGuard fails, Nest returns HTTP 500 with `{ "message": "Internal server error" }`; database error details and stack traces are not returned. This is intentional: a database outage should not be reported as invalid credentials.

## Upload dependency resolution

The lockfile resolves the shared Multer package to `2.5.0`, which is also the exact Multer dependency required by `@nestjs/platform-express`. The existing Express upload routes and Nest's HTTP exception filter therefore use the same installed Multer package. Multer `2.5.0` includes upstream security fixes relative to the prior lockfile's `2.3.0`, but its changelog also records multipart parsing behavior changes. The existing Express upload flows have not been fully characterized against those edge cases, so compatibility for unusual multipart field names and boundary-limit cases remains an unresolved risk. The version was not pinned back to `2.3.0` because that would retain known upstream vulnerabilities and conflict with Nest's exact dependency. See the [Multer changelog](https://github.com/expressjs/multer/blob/main/CHANGELOG.md).

## CORS

Nest configures credentialed CORS using the `FRONTEND_URL` environment variable, with `http://localhost:3000` as the fallback. See [main.ts](../src/nest/main.ts). An allowed origin receives its matching `Access-Control-Allow-Origin` header and `Access-Control-Allow-Credentials: true`; OPTIONS preflight is handled by the CORS middleware.

For a disallowed origin, Nest omits `Access-Control-Allow-Origin` but does not reject the request at the API layer. The browser enforces the cross-origin policy and prevents frontend JavaScript from reading the response. CORS is not API authentication or authorization.
