# Movie Reviews API

A REST API for a movie catalog with user reviews and ratings, built with **Node.js, Express, TypeScript and MongoDB (Mongoose)**. Users are authenticated with **JWT**, the API is documented with **Swagger**, and the code is covered by **unit, integration and API tests**.

- Manage movies: add, edit, delete, search and view details (title, release year, genres, director, actors, description)
- Manage reviews: add, edit, delete and list reviews, each with a 1–10 rating and free text
- Movie details always show the number of reviews and the average rating
- Users and permissions: register, log in, `user`/`admin` roles, ownership rules

## Tech stack

| Area               | Choice                                            |
| ------------------ | ------------------------------------------------- |
| Runtime / language | Node.js ≥ 20, TypeScript 5 (strict)               |
| Web framework      | Express 5                                         |
| Database           | MongoDB with Mongoose 8                           |
| Validation         | zod (strict schemas: unknown fields are rejected) |
| Auth               | JWT (jsonwebtoken), passwords hashed with bcrypt  |
| Docs               | OpenAPI 3 via swagger-jsdoc + swagger-ui-express  |
| Tests              | Jest + ts-jest, supertest, mongodb-memory-server  |
| Security headers   | helmet, cors                                      |

## Getting started

Requirements: Node.js 20+ and a running MongoDB (local or Atlas). The tests don't need MongoDB.

```bash
npm install
cp .env.example .env          # then set JWT_SECRET and the ADMIN_* values
npm run seed:admin            # creates the first admin from ADMIN_* (safe to re-run)
npm run seed:sample           # optional demo data: 3 users, 8 movies, 15 reviews (wipes those collections)
npm run dev                   # http://localhost:3000, Swagger at http://localhost:3000/api-docs
```

Demo users created by `seed:sample`: `admin_demo@example.com` (admin), `alice@example.com`, `bob@example.com`, all with password `password123`.

### Scripts

| Script                                                | What it does                                   |
| ----------------------------------------------------- | ---------------------------------------------- |
| `npm run dev`                                         | Start with auto-reload (tsx)                   |
| `npm run build` / `npm start`                         | Compile to `dist/` and run the compiled server |
| `npm test`                                            | All tests (unit + integration + API)           |
| `npm run test:unit` / `test:integration` / `test:api` | One layer only                                 |
| `npm run test:coverage`                               | All tests with a coverage report               |
| `npm run seed:admin`                                  | Create or promote the admin from `.env`        |
| `npm run seed:sample`                                 | Load demo data (refuses to run in production)  |
| `npm run lint` / `npm run format`                     | ESLint / Prettier                              |

### Environment variables

The server checks these at startup and refuses to start with a clear message if one is missing or malformed.

| Name                                              | Default | Purpose                                                                                                                                                |
| ------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PORT`                                            | `3000`  | HTTP port                                                                                                                                              |
| `MONGODB_URI`                                     | —       | MongoDB connection string                                                                                                                              |
| `JWT_SECRET`                                      | —       | Secret for signing tokens, at least 32 characters (`openssl rand -hex 32`)                                                                             |
| `JWT_EXPIRES_IN`                                  | `1h`    | Token lifetime: a number of seconds (`3600`) or a duration (`15m`, `1h`, `7d`)                                                                         |
| `AUTH_RATE_LIMIT`                                 | `20`    | Max account requests (login, register, profile update, password change, account deletion) per client IP per 15 minutes                                 |
| `CORS_ORIGIN`                                     | `*`     | `*` or a comma-separated list of allowed browser origins                                                                                               |
| `TRUST_PROXY`                                     | `false` | Set to `1` (the number of proxies) behind a reverse proxy, so rate limiting sees each client's real IP. `true` is refused: clients could fake their IP |
| `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | —       | Used only by `seed:admin`                                                                                                                              |

## API overview

Full, interactive documentation: **`/api-docs`** (Swagger UI), raw spec at **`/api-docs.json`**. To call protected endpoints in Swagger: register or log in, copy the `token`, click **Authorize** and paste it.

| Method | Path                           | Auth            | Description                                           |
| ------ | ------------------------------ | --------------- | ----------------------------------------------------- |
| POST   | `/api/auth/register`           | –               | Register (role is always `user`)                      |
| POST   | `/api/auth/login`              | –               | Log in, returns `{ user, token }`                     |
| GET    | `/api/auth/me`                 | user            | Current user                                          |
| PATCH  | `/api/auth/me`                 | user            | Change your username and/or email                     |
| GET    | `/api/auth/me/reviews`         | user            | Your own reviews, newest first (paginated)            |
| PATCH  | `/api/auth/me/password`        | user            | Change your password (old tokens stop working)        |
| POST   | `/api/auth/logout`             | user            | Log out everywhere (revokes all your tokens)          |
| DELETE | `/api/auth/me`                 | user            | Delete your account and reviews (not for admins)      |
| GET    | `/api/movies`                  | –               | Search/list movies (filters, sort, pagination)        |
| POST   | `/api/movies`                  | user            | Add a movie (caller becomes its creator)              |
| GET    | `/api/movies/:id`              | –               | Movie details incl. `reviewCount` and `averageRating` |
| PATCH  | `/api/movies/:id`              | creator / admin | Edit a movie                                          |
| DELETE | `/api/movies/:id`              | creator / admin | Delete a movie and its reviews                        |
| GET    | `/api/movies/:movieId/reviews` | –               | List a movie's reviews, newest first                  |
| POST   | `/api/movies/:movieId/reviews` | user            | Review a movie (one per user per movie)               |
| GET    | `/api/reviews/:id`             | –               | One review                                            |
| PATCH  | `/api/reviews/:id`             | author          | Edit your review                                      |
| DELETE | `/api/reviews/:id`             | author / admin  | Delete a review                                       |
| GET    | `/api/users`                   | admin           | List users                                            |
| GET    | `/api/users/:id`               | admin           | One user                                              |
| PATCH  | `/api/users/:id/role`          | admin           | Change a user's role (not your own)                   |
| DELETE | `/api/users/:id`               | admin           | Delete a user and their reviews (not yourself)        |
| GET    | `/api/health`                  | –               | Health check (503 while the database is disconnected) |

Search example: `GET /api/movies?title=matrix&genre=Sci-Fi&yearFrom=1990&yearTo=2010&minRating=8&sort=-averageRating&page=1&limit=10`

## Project structure

The code is split by feature. Inside each feature, responsibilities are separated: **routes** (URL + middleware wiring) → **controller** (HTTP in/out only) → **service** (business rules, no `req`/`res`) → **model** (Mongoose), with a **schemas** file for zod validation.

```
src/
  app.ts                  createApp(): middleware, routes, Swagger, error handling (no DB connection)
  server.ts               connects to MongoDB and starts listening
  config/                 env (validated process.env), db connect/disconnect
  middlewares/            authenticate, requireRole, validate, errorHandler, notFound
  modules/
    auth/                 register/login/me, password hashing, JWT helpers
    users/                User model, admin user management
    movies/               Movie model, CRUD, search (buildMovieFilter + listMovies)
    reviews/              Review model, CRUD, rating recalculation
  docs/swagger.ts         OpenAPI definition (per-route docs live in *.routes.ts)
  seed/sampleData.ts      demo data used by seed:sample (tested)
  utils/                  AppError, pagination, permissions, escapeRegex, toJSON
  types/express.ts        Request.user / Request.valid typings
scripts/                  seed-admin.ts, seed-sample.ts
tests/
  unit/                   pure functions and middlewares, no database
  integration/            services + real Mongoose models on an in-memory MongoDB
  api/                    HTTP requests through supertest against createApp()
  helpers/                in-memory DB lifecycle, factories, mocks
```

## Testing

| Layer       | Folder              | What it checks                                                                                                                                           |
| ----------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit        | `tests/unit`        | Validation schemas, error mapping, env parsing, JWT and password helpers, permission rules, search filter building, middlewares with mocked dependencies |
| Integration | `tests/integration` | Services against a real (in-memory) MongoDB: rating arithmetic, one-review-per-user, cascades, unique indexes, demo data                                 |
| API         | `tests/api`         | Real HTTP through supertest: status codes, response bodies, the full permission matrix, rate limiting, CORS, Swagger coverage of every route             |

```bash
npm test               # all layers
npm run test:coverage  # with coverage; the run fails below 90% lines
npm run lint           # ESLint (typescript-eslint)
npm run format:check   # Prettier
```

`mongodb-memory-server` starts one throwaway MongoDB for the whole run, and each test file gets its own database on it, so no database setup is needed. `npm run test:unit` uses its own config and doesn't start MongoDB at all. GitHub Actions runs lint, formatting, the build and the tests with coverage on every push.

### How TDD was applied

Each feature started from a failing test that I ran and watched fail for the expected reason, then the minimal code to make it pass, then a full-suite run.

- **First build (the commits up to `117e9de`):** each commit holds one feature's tests and its implementation together, so `git log` shows one commit per feature, not separate red and green steps.
- **Since the external code review:** the red and green steps are separate commits. The failing tests are committed first (`test: … (red)`), then the fix (`fix: … (green)` / `feat: … (green)`), so you can check out a red commit and see the tests fail.
- **Coverage-only commits:** commits that only add tests for behaviour that already worked (for example the full permission matrix) are labelled as coverage, not as red/green.

## Design decisions

The assignment leaves many details open on purpose. These are the decisions I made, each with its reason.

**Roles.** There are two roles: `user` (the default at registration) and `admin`. Nobody can register as an admin. The first admin is created by `npm run seed:admin` from env vars. If an account with that email already exists, the script promotes it and resets its username and password to the configured ones, so nobody can claim the admin email in advance. _Reason: self-registered admins would defeat the permission system._

**Who can do what:**

| Action                                                                                             | Anonymous | User               | Owner        | Admin                             |
| -------------------------------------------------------------------------------------------------- | --------- | ------------------ | ------------ | --------------------------------- |
| List, search or view movies and reviews                                                            | ✅        | ✅                 | ✅           | ✅                                |
| Create a movie                                                                                     | ❌ 401    | ✅                 | —            | ✅                                |
| Edit or delete a movie                                                                             | ❌ 401    | ❌ 403             | ✅ (creator) | ✅                                |
| Create a review                                                                                    | ❌ 401    | ✅ (one per movie) | —            | ✅                                |
| Edit a review                                                                                      | ❌ 401    | ❌ 403             | ✅ (author)  | ❌ 403                            |
| Delete a review                                                                                    | ❌ 401    | ❌ 403             | ✅ (author)  | ✅ (moderation)                   |
| View or edit own profile, list own reviews, change password, log out (`/auth/me…`, `/auth/logout`) | ❌ 401    | ✅                 | —            | ✅                                |
| Delete own account (`DELETE /auth/me`)                                                             | ❌ 401    | ✅                 | —            | ❌ 400 (keeps at least one admin) |
| List users, change a role, delete a user                                                           | ❌ 401    | ❌ 403             | —            | ✅                                |

_Reason: reading is public, like IMDb. Writing needs an identity. An admin can moderate (delete) a review but can't put words in someone's mouth (edit it)._

**Ownership is stored.** `Movie.createdBy` and `Review.user` hold the user's ObjectId. Clients can never set them: the service takes them from the JWT. _Reason: the assignment asks about exactly this, and ownership checks depend on it._

**One review per user per movie.** A unique index on `{movie, user}`. A second attempt returns 409. _Reason: otherwise one user could stuff the average._

**Rating scale.** An integer from 1 to 10. `averageRating` is rounded to 1 decimal and is `null` while the movie has no reviews. _Reason: "no reviews yet" is not the same as a bad rating; with `0`, an unrated movie would rank below one rated 1/10._

**Stored aggregates.** `Movie.reviewCount` and `Movie.averageRating` are kept on the movie document. `recalculateMovieRating(movieId)` runs a `$group` aggregate after every review create, update or delete, so the stored values are always the true values, never incremented by hand. _Reason: the movie list can sort by rating and show counts without a `$lookup` on every request._

**Cascades.** Deleting a user removes the account first, so its tokens stop working before its reviews are cleaned up.

- Deleting a movie also deletes its reviews.
- Deleting a user also deletes that user's reviews and recalculates the affected movies. Their movies stay, with `createdBy` still pointing at the deleted id.

_Reason: a movie in the catalog is shared content; a review is personal._

**Movie fields:**

| Field                          | Rule                                                                                                                                                                                               |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`                        | Required, trimmed, 1–200 chars                                                                                                                                                                     |
| `releaseYear`                  | Required, integer from 1888 to the current year + 5                                                                                                                                                |
| `genres`                       | Required, 1–5 values from a fixed list: Action, Adventure, Animation, Comedy, Crime, Documentary, Drama, Family, Fantasy, History, Horror, Music, Mystery, Romance, Sci-Fi, Thriller, War, Western |
| `director`                     | Required, 1–100 chars                                                                                                                                                                              |
| `actors`                       | Array of strings, each 1–100 chars, at most 50, no repeats, default `[]`                                                                                                                           |
| `description`                  | Up to 2000 chars, default `''`                                                                                                                                                                     |
| `createdBy`                    | Server-set                                                                                                                                                                                         |
| `reviewCount`, `averageRating` | Server-set                                                                                                                                                                                         |
| `createdAt`, `updatedAt`       | Server-set (timestamps)                                                                                                                                                                            |

Genres can't repeat within a movie. `{title, releaseYear}` is unique regardless of letter case ("The Matrix" and "the matrix" from 1999 are the same movie), and a duplicate returns 409. _Reason: the assignment says "genre", but real movies have several. A fixed list makes filtering reliable._

**Review fields.**

| Field                    | Rule                            |
| ------------------------ | ------------------------------- |
| `movie`                  | Server-set, from the URL        |
| `user`                   | Server-set, from the JWT        |
| `rating`                 | Required, integer from 1 to 10  |
| `text`                   | Required, trimmed, 1–2000 chars |
| `createdAt`, `updatedAt` | Server-set (timestamps)         |

A review is returned with `user` populated as `{id, username}`.

**User fields:**

| Field                    | Rule                                                                                            |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| `username`               | Unique (case-insensitive: `alice` and `ALICE` count as the same), 3–30 chars, `^[a-zA-Z0-9_]+$` |
| `email`                  | Unique, stored lowercase, valid email, at most 254 chars                                        |
| `passwordHash`           | bcrypt, cost 10, `select: false`, never serialized                                              |
| `role`                   | `user` or `admin`                                                                               |
| `createdAt`, `updatedAt` | Timestamps                                                                                      |

The password must be at least 8 characters and at most 72 bytes, and can't be only spaces. bcrypt ignores everything after byte 72, and a Hebrew letter takes 2 bytes, so the limit counts bytes (about 36 Hebrew letters), not characters.

**Your own account.** Any user can change their username or email (`PATCH /api/auth/me`; a taken one returns 409), list their own reviews (`GET /api/auth/me/reviews`), change their password (`PATCH /api/auth/me/password`, needs the current password), log out everywhere (`POST /api/auth/logout`) and delete their account with their reviews (`DELETE /api/auth/me`, needs the password). Admins can't delete their own account. _Reason: user management means users can manage themselves, not only be managed by an admin; the admin rule keeps the system from ending up with no admin._

**JWT.** Payload `{ sub: userId, ver: tokenVersion }`, signed with HS256 using `JWT_SECRET`, with expiry `JWT_EXPIRES_IN` (default `1h`). The header must be exactly `Bearer <token>` (the word `Bearer` in any letter case). The `authenticate` middleware loads the user from the database on every request, which means:

- a deleted user's token returns 401;
- a role change takes effect immediately, because the role is not trusted from the token;
- logout and password changes increase the user's `tokenVersion`, so every older token returns 401.

When `seed:admin` takes over an existing account with the admin email, it also bumps `tokenVersion`, so whoever registered that email first loses access immediately.

There are no refresh tokens (YAGNI for this assignment). Login, register, profile update, password change and account deletion are rate-limited per client IP (`AUTH_RATE_LIMIT`, 429 when exceeded). Behind a reverse proxy, set `TRUST_PROXY` so the limit applies per real client, not per proxy.

**Search and pagination.** `GET /api/movies` accepts the parameters below. Anything unknown, blank (`?minRating=`) or out of range returns 400.

| Parameter            | Meaning                                                                                                                                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`              | Case-insensitive substring; regex-escaped                                                                                                                                                                                                   |
| `genre`              | One genre from the list                                                                                                                                                                                                                     |
| `director`           | Case-insensitive substring                                                                                                                                                                                                                  |
| `actor`              | Case-insensitive substring match on any actor                                                                                                                                                                                               |
| `year`               | Exact year                                                                                                                                                                                                                                  |
| `yearFrom`, `yearTo` | Inclusive year range (`yearFrom` must not be after `yearTo`; can't be combined with `year`)                                                                                                                                                 |
| `minRating`          | Number from 0 to 10. Any value, even 0, leaves out movies without reviews                                                                                                                                                                   |
| `sort`               | One of `title`, `-title`, `releaseYear`, `-releaseYear`, `averageRating`, `-averageRating`, `reviewCount`, `-reviewCount`, `createdAt`, `-createdAt`. Default: `-createdAt`. Movies without reviews always come last when sorting by rating |
| `page`               | 1–100000, default 1                                                                                                                                                                                                                         |
| `limit`              | 1–100, default 20                                                                                                                                                                                                                           |

Review lists use `page` and `limit` the same way and are sorted newest first.

**Response shapes:**

| Case              | Shape                                                          |
| ----------------- | -------------------------------------------------------------- |
| Single resource   | The resource JSON directly, with `id` (not `_id`) and no `__v` |
| List              | `{ data: T[], page, limit, total, totalPages }`                |
| Register or login | `{ user, token }`                                              |
| Delete            | 204 with no body                                               |
| Any error         | `{ error: { code, message, details? } }`                       |

Error codes:

| Code                | Status                           |
| ------------------- | -------------------------------- |
| `VALIDATION_ERROR`  | 400                              |
| `INVALID_ID`        | 400                              |
| `UNAUTHORIZED`      | 401                              |
| `FORBIDDEN`         | 403                              |
| `NOT_FOUND`         | 404                              |
| `CONFLICT`          | 409                              |
| `PAYLOAD_TOO_LARGE` | 413 (body over 100 KB)           |
| `TOO_MANY_REQUESTS` | 429 (login/register rate limit)  |
| `INTERNAL_ERROR`    | 500 (no stack trace in the body) |

A Mongo duplicate-key error (11000) becomes `CONFLICT`. A Mongoose `CastError` becomes `INVALID_ID`. A malformed JSON body becomes `VALIDATION_ERROR`. Other client errors from body parsing (such as an unsupported encoding) keep their 4xx status.

**Login failures.** A wrong email and a wrong password both return 401 with the same message, `"Invalid email or password"`, and take the same time (an unknown email is still checked against a dummy bcrypt hash). _Reason: no user enumeration at login. Registration does reveal that an email is taken (409), which every sign-up form without email verification has to do._

**Admin self-protection.** An admin can't change their own role or delete themselves; both return 400. _Reason: otherwise the system could end up with no admin._

**V2 readiness (AI review summaries and smarter search). Nothing here is built in v1.** v2 will add an AI API that summarizes a movie's reviews and improves search. v1 keeps the data in a shape v2 can use without a migration:

- **Review text is stored as the user wrote it** (trimmed only, no HTML or formatting), one document per review in its own `reviews` collection. _Reason: v2 can pull every review of a movie with one indexed query and send the text to the AI as-is._
- **Every movie and review has `createdAt`/`updatedAt`**, and both collections are indexed on them (`reviews: {movie:1, updatedAt:-1}`, `movies: {updatedAt:-1}`). _Reason: v2 can find "reviews changed since this movie's summary was made" and re-summarize only those movies, instead of everything._
- **Server-computed fields follow one pattern.** `reviewCount`/`averageRating` are computed by the server and rejected if a client sends them. v2's `aiSummary`, `aiSummaryUpdatedAt` and `embedding` will be added the same way: optional, server-owned fields. Existing documents simply lack them, so no migration is needed.
- **Fields stay structured.** Genres come from a fixed list, actors are an array, and the rating is an integer, not text. _Reason: they work as precise filters next to AI search, and as clean input for prompts._
- **Search goes through one function.** `buildMovieFilter(q)` in the movies service turns query params into a Mongo filter. _Reason: v2 can add semantic search next to it (or merge the results) without touching routes, controllers or the existing filters._
- **AI work will live in its own module.** v2 adds `src/modules/ai/`, which reads data only through the existing services. _Reason: the AI provider can be swapped or mocked in tests without touching v1 code._

## Known limitations

- **No transactions.** Deletes and rating updates run as separate MongoDB operations, because transactions need a replica set and the assignment uses a single local MongoDB. If two reviews of the same movie are saved at exactly the same moment, its stored average can be off until the next review change.
- **`DELETE /api/auth/me` takes a JSON body** (the password confirmation). HTTP allows a body on DELETE but gives it no defined meaning, so some proxies and clients drop it. Swagger UI, curl and supertest send it fine; a v2 could move the confirmation to a header or a `POST /api/auth/me/delete`.
- **Two reads per authenticated profile request.** `authenticate` loads the user to check the token, and `GET /api/auth/me` loads it again to return it. It's one extra lookup by `_id`, which costs about a millisecond, so I kept the layers separate.
- **Two admins acting on each other.** An admin can't demote or delete themselves, but two admins who demote each other at the same moment could leave none. `npm run seed:admin` restores one.
- **Changing your email doesn't ask for the password.** There is no password reset by email, so a stolen token can't be turned into a takeover this way; changing the password or deleting the account does ask for it.
- **Search uses regular expressions.** Title, director and actor search are case-insensitive substring matches, which MongoDB can't serve from an index (sorting can: every sort option is backed by an index, except the rating sort, which has to put unrated movies last). There is also no rate limit on public reads. That's fine for a course-sized catalog; v2's AI search is the planned replacement.
- **Dependencies.** Mongoose 8 is pinned to MongoDB driver 6.22, which fixes the advisory about leaked database replies. One advisory remains: a malicious DNS record for a `mongodb+srv://` address can redirect database traffic (fixed in driver 7). Mongoose 9 brings driver 7, but that driver currently fails inside Jest's sandbox, so the upgrade waits. `npm audit` also lists zod (oversized arrays; request bodies are capped at 100 KB and every array has a small maximum) and swagger-jsdoc's glob (it only reads the project's own route files at startup).

## Roadmap (v2)

v2 will add an AI API that **summarizes each movie's reviews** and **improves search** (for example, semantic "movies like X" queries). v1 deliberately contains no AI code, but the data is already shaped for it; see _V2 readiness_ above. In short: review text is stored as written, every record has indexed `updatedAt` timestamps so only changed movies need re-summarizing, new AI fields (`aiSummary`, `embedding`) can be added without a migration, and search goes through a single `buildMovieFilter` function that AI search can sit next to.
