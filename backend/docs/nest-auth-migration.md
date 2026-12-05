# NestJS Authentication Migration

The NestJS application exposes the authentication API on the configured `PORT`. It uses Nest's Express HTTP adapter.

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

The PasswordChangeGuard is not applied globally or to these routes. In particular, `/api/auth/change-password` remains usable by a user whose `mustChangePassword` flag is true.

## JWT and cookie behavior

The Nest JwtAuthGuard accepts a Bearer token or the `accessToken` cookie, verifies the existing JWT configuration, and then loads the current role, active state, and `mustChangePassword` value from Prisma. Authorization state is taken from the database, not trusted from a potentially stale role claim. The request identity contains `sub`, `role`, and `mustChangePassword`; it does not contain password hashes.

Login and successful email verification set `accessToken`. Cookie options are `httpOnly`, `sameSite: "lax"`, `secure` in production, and a 24-hour `maxAge`. Logout clears the cookie. The cookie has no explicit `domain` or `path`; Nest's Express adapter applies its defaults. The JWT lifetime is one day.

The `/me` response uses the existing public-user mapping: it omits `passwordHash`, and does not include the separate password-reset-token or email-verification-code relations.

## Rate limits

The existing limiter instances are applied to Nest routes in [auth.module.ts](../src/modules/auth/auth.module.ts):

- Register and login share a limit of 20 requests per 15 minutes.
- Verify-email, forgot-password, and reset-password share a limit of 5 requests per hour.

The configured limiter uses its default in-memory store; it is process-local. Separate backend processes and multiple workers or servers do not share counters. Admin-invitation acceptance shares the password-reset limiter.

## Errors

Nest uses [HttpExceptionFilter](../src/common/filters/http-exception.filter.ts) to return JSON error responses. Application `AppError` status codes are preserved, validation errors return a structured 400 response, and unexpected errors are sanitized.

HTTP request DTOs are validated by the centralized Nest `ValidationPipe` with `whitelist`, `forbidNonWhitelisted`, and `transform` enabled. Unknown request properties are intentionally rejected with HTTP 400; valid DTO fields are transformed only where the DTO declares an explicit transformation.

If the Prisma user lookup in JwtAuthGuard fails, Nest returns HTTP 500 with `{ "message": "Internal server error" }`; database error details and stack traces are not returned. This is intentional: a database outage should not be reported as invalid credentials.

## Upload dependency resolution

The lockfile resolves Multer to `2.5.0`, the version required by `@nestjs/platform-express`. It includes upstream security fixes relative to the prior lockfile's `2.3.0`; its changelog also records multipart parsing behavior changes. Compatibility for unusual multipart field names and boundary-limit cases remains an unresolved risk. The version was not pinned back to `2.3.0` because that would retain known upstream vulnerabilities and conflict with Nest's platform dependency. See the [Multer changelog](https://github.com/expressjs/multer/blob/main/CHANGELOG.md).

## CORS

Nest configures credentialed CORS using the `FRONTEND_URL` environment variable, with `http://localhost:3000` as the fallback. See [main.ts](../src/nest/main.ts). An allowed origin receives its matching `Access-Control-Allow-Origin` header and `Access-Control-Allow-Credentials: true`; OPTIONS preflight is handled by the CORS middleware.

For a disallowed origin, Nest omits `Access-Control-Allow-Origin` but does not reject the request at the API layer. The browser enforces the cross-origin policy and prevents frontend JavaScript from reading the response. CORS is not API authentication or authorization.
