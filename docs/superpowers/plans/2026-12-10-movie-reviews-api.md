# Movie Reviews REST API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A documented, tested REST API for a movie catalog with user reviews, ratings and JWT-based permissions, delivered as a public GitHub repo plus a demo video.

**Architecture:** Express app built by a `createApp()` factory (no DB connection inside, so tests can mount it). Code is split into feature modules (`auth`, `users`, `movies`, `reviews`). Each module has routes → controller → service → Mongoose model, plus a zod schema file for validation. Cross-cutting concerns (errors, validation, auth, Swagger) live in `middlewares/` and `docs/`. A movie stores its review count and average rating, and the service recalculates both whenever a review changes.

**Tech Stack:** Node.js ≥ 20 (dev machine has v26), TypeScript 5 (CommonJS output), Express 5, Mongoose 8, zod, jsonwebtoken, bcryptjs, swagger-jsdoc + swagger-ui-express, helmet, cors, dotenv; Jest + ts-jest + supertest + mongodb-memory-server for tests.

**Spec:** `../מטלה 1 — פיתוח מערכת Movie Reviews.pdf` (homework PDF, one level above the repo). The PDF is short and leaves gaps on purpose. **Design Decisions** below fills them, and is part of the spec for this plan.

## Global Constraints

- Repo root: `hw1/movie-reviews-api/` (this folder). It must be a **public** GitHub repo. Don't commit the homework PDF or any `.env`.
- Backend: Node.js + Express + TypeScript. Database: MongoDB through Mongoose. No other database.
- Separation of concerns: routes hold no logic, controllers hold no DB calls, and services never touch `req`/`res`.
- REST API documented with Swagger, served at `GET /api-docs` (UI) and `GET /api-docs.json` (raw spec).
- Users are authenticated with JWT (`Authorization: Bearer <token>`).
- Tests: unit, integration and API, written test-first (TDD: red → green → commit). Every task commits after its tests pass.
- Every request body/query/params is validated, and every error goes through one error handler using one JSON shape.
- All routes live under the `/api` prefix.
- Strict TypeScript (`"strict": true`). `npm test` must pass with no running MongoDB (it uses mongodb-memory-server).
- No AI code, AI dependencies or AI fields in v1. The data must still be ready for v2 AI features (see **V2 readiness**).

## Design Decisions (filling the gaps the PDF leaves open on purpose)

Each decision gets a one-line reason. The final task copies this section into the README so the grader can see the reasoning.

**Roles.** There are two roles: `user` (the default at registration) and `admin`. Nobody can register as an admin. The first admin is created by `npm run seed:admin` from env vars. *Reason: self-registered admins would defeat the permission system.*

**Who can do what:**

| Action | Anonymous | User | Owner | Admin |
|---|---|---|---|---|
| List, search or view movies and reviews | ✅ | ✅ | ✅ | ✅ |
| Create a movie | ❌ 401 | ✅ | — | ✅ |
| Edit or delete a movie | ❌ 401 | ❌ 403 | ✅ (creator) | ✅ |
| Create a review | ❌ 401 | ✅ (one per movie) | — | ✅ |
| Edit a review | ❌ 401 | ❌ 403 | ✅ (author) | ❌ 403 |
| Delete a review | ❌ 401 | ❌ 403 | ✅ (author) | ✅ (moderation) |
| View own profile (`/auth/me`) | ❌ 401 | ✅ | — | ✅ |
| List users, change a role, delete a user | ❌ 401 | ❌ 403 | — | ✅ |

*Reason: reading is public, like IMDb. Writing needs an identity. An admin can moderate (delete) a review but can't put words in someone's mouth (edit it).*

**Ownership is stored.** `Movie.createdBy` and `Review.user` hold the user's ObjectId. Clients can never set them: the service takes them from the JWT. *Reason: the PDF asks about exactly this, and ownership checks depend on it.*

**One review per user per movie.** A unique index on `{movie, user}`. A second attempt returns 409. *Reason: otherwise one user could stuff the average.*

**Rating scale.** An integer from 1 to 10. `averageRating` is rounded to 1 decimal and is `0` when `reviewCount` is `0`.

**Stored aggregates.** `Movie.reviewCount` and `Movie.averageRating` are kept on the movie document. `recalculateMovieRating(movieId)` runs a `$group` aggregate after every review create, update or delete, so the stored values are always the true values, never incremented by hand. *Reason: the movie list can sort by rating and show counts without a `$lookup` on every request.*

**Cascades.**
- Deleting a movie also deletes its reviews.
- Deleting a user also deletes that user's reviews and recalculates the affected movies. Their movies stay, with `createdBy` still pointing at the deleted id.

*Reason: a movie in the catalog is shared content; a review is personal.*

**Movie fields:**

| Field | Rule |
|---|---|
| `title` | Required, trimmed, 1–200 chars |
| `releaseYear` | Required, integer from 1888 to the current year + 5 |
| `genres` | Required, 1–5 values from a fixed list: Action, Adventure, Animation, Comedy, Crime, Documentary, Drama, Family, Fantasy, History, Horror, Music, Mystery, Romance, Sci-Fi, Thriller, War, Western |
| `director` | Required, 1–100 chars |
| `actors` | Array of strings, each 1–100 chars, at most 50, default `[]` |
| `description` | Up to 2000 chars, default `''` |
| `createdBy` | Server-set |
| `reviewCount`, `averageRating` | Server-set |
| `createdAt`, `updatedAt` | Server-set (timestamps) |

`{title, releaseYear}` is unique, and a duplicate returns 409. *Reason: the PDF says "ז'אנר" (genre), but real movies have several. A fixed list makes filtering reliable.*

**Review fields.**

| Field | Rule |
|---|---|
| `movie` | Server-set, from the URL |
| `user` | Server-set, from the JWT |
| `rating` | Required, integer from 1 to 10 |
| `text` | Required, trimmed, 1–2000 chars |
| `createdAt`, `updatedAt` | Server-set (timestamps) |

A review is returned with `user` populated as `{id, username}`.

**User fields:**

| Field | Rule |
|---|---|
| `username` | Unique, 3–30 chars, `^[a-zA-Z0-9_]+$` |
| `email` | Unique, stored lowercase, valid email |
| `passwordHash` | bcrypt, cost 10, `select: false`, never serialized |
| `role` | `user` or `admin` |
| `createdAt`, `updatedAt` | Timestamps |

The password must be 8–72 chars (72 is the bcrypt limit).

**JWT.** Payload `{ sub: userId }`, signed with HS256 using `JWT_SECRET`, with expiry `JWT_EXPIRES_IN` (default `1h`). The `authenticate` middleware loads the user from the database on every request, which means:
- a deleted user's token returns 401;
- a role change takes effect immediately, because the role is not trusted from the token.

There are no refresh tokens (YAGNI for this assignment).

**Search and pagination.** `GET /api/movies` accepts the parameters below. Anything unknown, or out of range, returns 400.

| Parameter | Meaning |
|---|---|
| `title` | Case-insensitive substring; regex-escaped |
| `genre` | One genre from the list |
| `director` | Case-insensitive substring |
| `actor` | Case-insensitive substring match on any actor |
| `year` | Exact year |
| `minRating` | Number from 0 to 10 |
| `sort` | One of `title`, `-title`, `releaseYear`, `-releaseYear`, `averageRating`, `-averageRating`, `createdAt`, `-createdAt`. Default: `-createdAt` |
| `page` | ≥ 1, default 1 |
| `limit` | 1–100, default 20 |

Review lists use `page` and `limit` the same way and are sorted newest first.

**Response shapes:**

| Case | Shape |
|---|---|
| Single resource | The resource JSON directly, with `id` (not `_id`) and no `__v` |
| List | `{ data: T[], page, limit, total, totalPages }` |
| Register or login | `{ user, token }` |
| Delete | 204 with no body |
| Any error | `{ error: { code, message, details? } }` |

Error codes:

| Code | Status |
|---|---|
| `VALIDATION_ERROR` | 400 |
| `INVALID_ID` | 400 |
| `UNAUTHORIZED` | 401 |
| `FORBIDDEN` | 403 |
| `NOT_FOUND` | 404 |
| `CONFLICT` | 409 |
| `INTERNAL_ERROR` | 500 (no stack trace in the body) |

A Mongo duplicate-key error (11000) becomes `CONFLICT`. A Mongoose `CastError` becomes `INVALID_ID`. A malformed JSON body becomes `VALIDATION_ERROR`.

**Login failures.** A wrong email and a wrong password both return 401 with the same message, `"Invalid email or password"`. *Reason: no user enumeration.*

**Admin self-protection.** An admin can't change their own role or delete themselves; both return 400. *Reason: otherwise the system could end up with no admin.*

**V2 readiness (AI review summaries and smarter search). Nothing here is built in v1.** v2 will add an AI API that summarizes a movie's reviews and improves search. v1 keeps the data in a shape v2 can use without a migration:

- **Review text is stored as the user wrote it** (trimmed only, no HTML or formatting), one document per review in its own `reviews` collection. *Reason: v2 can pull every review of a movie with one indexed query and send the text to the AI as-is.*
- **Every movie and review has `createdAt`/`updatedAt`**, and both collections are indexed on them (`reviews: {movie:1, updatedAt:-1}`, `movies: {updatedAt:-1}`). *Reason: v2 can find "reviews changed since this movie's summary was made" and re-summarize only those movies, instead of everything.*
- **Server-computed fields follow one pattern.** `reviewCount`/`averageRating` are computed by the server and rejected if a client sends them. v2's `aiSummary`, `aiSummaryUpdatedAt` and `embedding` will be added the same way: optional, server-owned fields. Existing documents simply lack them, so no migration is needed.
- **Fields stay structured.** Genres come from a fixed list, actors are an array, and the rating is an integer, not text. *Reason: they work as precise filters next to AI search, and as clean input for prompts.*
- **Search goes through one function.** `buildMovieFilter(q)` in the movies service turns query params into a Mongo filter. *Reason: v2 can add semantic search next to it (or merge the results) without touching routes, controllers or the existing filters.*
- **AI work will live in its own module.** v2 adds `src/modules/ai/`, which reads data only through the existing services. *Reason: the AI provider can be swapped or mocked in tests without touching v1 code.*

## Review Focus

These are the five input classes most likely to break a real user that no feature test would naturally cover. Each one is pinned by a test in the task named on its line.

1. **Malformed ObjectId in a path** (`/api/movies/123`, `/api/reviews/abc`) → 400 `INVALID_ID`, never 500. *Task 2 (handler mapping) and Task 7 (API test).*
2. **Mass assignment.** A body that sends `reviewCount`, `averageRating`, `createdBy`, `role`, `user`, `movie` or `passwordHash` → 400 `VALIDATION_ERROR` (strict schemas), and the stored document is unchanged. *Task 4 (register with `role:"admin"`), Task 7 (movie) and Task 10 (review).*
3. **Stale aggregates.** After a review is edited, after one is deleted, after the last one is deleted (count 0, avg 0), and after the author is deleted, the movie's `reviewCount`/`averageRating` match the reviews actually stored. *Task 9 and Task 11.*
4. **Regex metacharacters in search** (`?title=(`, `?title=.*`) are matched literally → 200 with an empty or literal-match list, never 500 and never match-all. *Task 8.*
5. **Bad tokens.** A token that is expired, signed with another secret, malformed, missing `Bearer`, or belongs to a deleted user → 401 `UNAUTHORIZED`. *Task 4 (unit) and Task 5 (API).*

---

## File Structure

```
movie-reviews-api/
  package.json, tsconfig.json, jest.config.ts, .gitignore, .env.example, README.md
  .github/workflows/ci.yml
  src/
    app.ts                     createApp(): Express — middleware, routes, docs, error handling
    server.ts                  loads env, connectDb, app.listen
    config/env.ts              env (zod-validated process.env)
    config/db.ts               connectDb(uri), disconnectDb()
    types/express.d.ts         Request.user?: AuthUser; Request.valid
    utils/AppError.ts          AppError + factory helpers
    utils/escapeRegex.ts
    utils/pagination.ts        paginationSchema, toPaginated()
    utils/permissions.ts       canModify(actor, ownerId)
    middlewares/errorHandler.ts, notFound.ts, validate.ts, authenticate.ts, requireRole.ts
    modules/auth/              password.ts, jwt.ts, auth.schemas.ts, auth.service.ts, auth.controller.ts, auth.routes.ts
    modules/users/             user.model.ts, users.schemas.ts, users.service.ts, users.controller.ts, users.routes.ts
    modules/movies/            movie.model.ts, genres.ts, movies.schemas.ts, movies.service.ts, movies.controller.ts, movies.routes.ts
    modules/reviews/           review.model.ts, reviews.schemas.ts, reviews.service.ts, reviews.controller.ts, reviews.routes.ts
    docs/swagger.ts            swaggerSpec (swagger-jsdoc), component schemas
  scripts/seed-admin.ts, scripts/seed-sample.ts
  tests/
    helpers/db.ts              startTestDb(), clearTestDb(), stopTestDb()
    helpers/factories.ts       createUser(), authHeader(), seedMovie(), seedReview()
    unit/                      pure functions & middlewares (no DB)
    integration/               services + models against in-memory Mongo
    api/                       supertest against createApp()
```

Test layers, as this project uses the PDF's three terms:
- **Unit:** one function or middleware, no DB, with dependencies faked.
- **Integration:** a service plus its real Mongoose model on mongodb-memory-server.
- **API:** HTTP through `supertest(createApp())` with the in-memory DB, checking status, body and side effects.

## Shared Interfaces (used across tasks)

```ts
// src/types/express.d.ts
type Role = 'user' | 'admin';
interface AuthUser { id: string; role: Role; username: string }
declare module 'express-serve-static-core' {
  interface Request { user?: AuthUser; valid: { body?: any; query?: any; params?: any } }
}

// src/utils/pagination.ts
interface Paginated<T> { data: T[]; page: number; limit: number; total: number; totalPages: number }
```

---

### Task 1: Project scaffold, config, health endpoint

**Files:**
- Create: `package.json`, `tsconfig.json`, `jest.config.ts`, `.gitignore`, `.env.example`, `src/config/env.ts`, `src/config/db.ts`, `src/app.ts`, `src/server.ts`, `tests/helpers/db.ts`
- Test: `tests/api/health.test.ts`

**Interfaces:**
- Produces:
  - `createApp(): express.Express`
  - `env: { NODE_ENV: string; PORT: number; MONGODB_URI: string; JWT_SECRET: string; JWT_EXPIRES_IN: string; ADMIN_EMAIL?: string; ADMIN_PASSWORD?: string; ADMIN_USERNAME?: string }`
  - `connectDb(uri: string): Promise<void>` and `disconnectDb(): Promise<void>`
  - Test helpers `startTestDb()`, `clearTestDb()`, `stopTestDb()`, each returning `Promise<void>`

- [ ] **Step 1: Initialize the repo and dependencies.**
  - In `hw1/movie-reviews-api`, run `git init` and `npm init -y`.
  - Install the runtime deps: express@5, mongoose@8, zod, jsonwebtoken, bcryptjs, dotenv, helmet, cors, swagger-jsdoc, swagger-ui-express.
  - Install the dev deps: typescript, tsx, @types/* (express, jsonwebtoken, bcryptjs, cors, swagger-jsdoc, swagger-ui-express, supertest, jest, node), jest, ts-jest, supertest, mongodb-memory-server.
  - `tsconfig`: `strict`, `module: commonjs`, `target: es2022`, `outDir: dist`, `rootDir: .`, `esModuleInterop: true`.
  - Scripts:
    - `dev`: tsx watch src/server.ts
    - `build`: tsc
    - `start`: node dist/src/server.js
    - `test`: jest --runInBand
    - `test:unit`, `test:integration`, `test:api`: jest with the matching folder
    - `test:coverage`: jest --coverage --runInBand
    - `seed:admin`, `seed:sample`
  - `.gitignore`: node_modules, dist, coverage, .env.
  - `.env.example` lists every key of `env`. In the test environment, `env.ts` uses `JWT_SECRET=test-secret`.

- [ ] **Step 2: Write the failing tests** in `tests/api/health.test.ts`:
  - `GET /api/health` → 200 `{ status: 'ok' }`.
  - `GET /api/does-not-exist` → 404, with `body.error.code === 'NOT_FOUND'`. (Write this test now; it passes after Task 2.)

- [ ] **Step 3: Run `npx jest tests/api/health.test.ts`.** Expected: FAIL because `createApp` isn't found.

- [ ] **Step 4: Implement `createApp()`.**
  - It applies `helmet()`, `cors()` and `express.json({ limit: '100kb' })`, then mounts `GET /api/health`.
  - `server.ts` calls `connectDb(env.MONGODB_URI)` and then `listen(env.PORT)`.
  - `tests/helpers/db.ts` starts a `MongoMemoryServer`, connects mongoose, clears every collection in `clearTestDb`, and stops in `stopTestDb`.

- [ ] **Step 5: Run the health test.** Expected: the 200 test passes. The 404 test is allowed to fail until Task 2; mark it `it.todo` if you prefer.

- [ ] **Step 6: Commit.** `chore: scaffold TypeScript Express app with health endpoint`

---

### Task 2: Error handling and request validation

**Files:**
- Create: `src/utils/AppError.ts`, `src/middlewares/errorHandler.ts`, `src/middlewares/notFound.ts`, `src/middlewares/validate.ts`, `src/types/express.d.ts`, `src/utils/escapeRegex.ts`, `src/utils/pagination.ts`
- Modify: `src/app.ts` (mount `notFound`, then `errorHandler`, last)
- Test: `tests/unit/errorHandler.test.ts`, `tests/unit/validate.test.ts`, `tests/unit/escapeRegex.test.ts`, `tests/unit/pagination.test.ts`

**Interfaces:**
- Produces:
  - `class AppError extends Error { status: number; code: ErrorCode; details?: unknown }`
  - Factories: `badRequest(msg, details?)`, `unauthorized(msg?)`, `forbidden(msg?)`, `notFound(msg?)`, `conflict(msg)`
  - `validate(schemas: { body?: ZodTypeAny; query?: ZodTypeAny; params?: ZodTypeAny }): RequestHandler` — puts parsed values on `req.valid.*` and also replaces `req.body`. In Express 5, `req.query` is read-only, so query values are available **only** from `req.valid.query`.
  - `objectIdParam(name: string): ZodObject`, which uses `mongoose.isValidObjectId` and fails with code `INVALID_ID`
  - `escapeRegex(s: string): string`
  - `paginationSchema` (zod: `page` default 1, min 1; `limit` default 20, 1–100, both coerced from strings)
  - `toPaginated<T>(data: T[], total: number, page: number, limit: number): Paginated<T>`

- [ ] **Step 1: Write the failing unit tests.** Call `errorHandler(err, req, res, next)` with a mock `res`.
  - `AppError(403,'FORBIDDEN','x')` → status 403, body `{error:{code:'FORBIDDEN',message:'x'}}`.
  - A `ZodError` → 400 `VALIDATION_ERROR`, with `details` = an array of `{path, message}`.
  - `new mongoose.Error.CastError('ObjectId','123','_id')` → 400 `INVALID_ID`.
  - `{ code: 11000, keyValue: { email: 'a@b.c' } }` → 409 `CONFLICT`, with a message naming the field `email`.
  - A JSON `SyntaxError` with `type: 'entity.parse.failed'` → 400 `VALIDATION_ERROR`.
  - A plain `new Error('boom')` → 500 `INTERNAL_ERROR`, and the body has no `stack` and does not contain `'boom'`.
  - `validate({ params: objectIdParam('id') })` with `id='123'` → calls `next` with an AppError 400 `INVALID_ID`. A valid id → `next()` with no argument, and `req.valid.params.id` is set.
  - `escapeRegex('a.*(b')` → `'a\\.\\*\\(b'`.
  - `paginationSchema.parse({})` → `{page:1,limit:20}`. `{limit:'500'}` throws. `toPaginated([..3], 45, 2, 20).totalPages === 3`.

- [ ] **Step 2: Run `npm run test:unit`.** Expected: FAIL because the modules aren't found.

- [ ] **Step 3: Implement the modules listed in Interfaces.** `errorHandler` logs 500s with `console.error` unless `NODE_ENV === 'test'`.

- [ ] **Step 4: Run `npm test`.** Expected: PASS, including the 404 test from Task 1.

- [ ] **Step 5: Commit.** `feat: central error handling, zod validation middleware, pagination utils`

---

### Task 3: User model, password hashing, JWT utilities

**Files:**
- Create: `src/modules/users/user.model.ts`, `src/modules/auth/password.ts`, `src/modules/auth/jwt.ts`
- Test: `tests/unit/password.test.ts`, `tests/unit/jwt.test.ts`, `tests/integration/user.model.test.ts`

**Interfaces:**
- Produces:
  - `User` model with the fields in Design Decisions. `toJSON` turns `_id` into `id` and removes `__v` and `passwordHash`.
  - `type PublicUser = { id: string; username: string; email: string; role: Role; createdAt: string }`
  - `hashPassword(plain: string): Promise<string>` and `verifyPassword(plain: string, hash: string): Promise<boolean>`
  - `signToken(userId: string): string` and `verifyToken(token: string): { sub: string }`. `verifyToken` throws `unauthorized()` on any failure.

- [ ] **Step 1: Write the failing tests.**
  - **Unit:**
    - `verifyPassword('secret123', await hashPassword('secret123'))` is true; with the wrong password it is false; the hash is not equal to the plain text.
    - `verifyToken(signToken(id)).sub === id`.
    - A token signed with `'other-secret'` throws an AppError with status 401.
    - A token signed with `expiresIn: -10` throws 401.
    - `'garbage'` throws 401.
  - **Integration** (in-memory DB):
    - A created user's `toJSON()` has `id`, has no `_id`/`passwordHash`/`__v`, and `role === 'user'`.
    - A duplicate email in different case (`A@x.com` vs `a@x.com`) rejects with code 11000.
    - `User.findById(id)` doesn't return `passwordHash` unless `.select('+passwordHash')` is used.

- [ ] **Step 2: Run** `npx jest tests/unit/password.test.ts tests/unit/jwt.test.ts tests/integration/user.model.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement the model and the utilities.** Make sure `User.init()` builds the unique indexes before the duplicate test runs: `await User.init()` in the test's `beforeAll`.

- [ ] **Step 4: Run the same command.** Expected: PASS.

- [ ] **Step 5: Commit.** `feat: user model with password hashing and JWT helpers`

---

### Task 4: Auth service, routes and authenticate middleware

**Files:**
- Create: `src/modules/auth/auth.schemas.ts`, `auth.service.ts`, `auth.controller.ts`, `auth.routes.ts`, `src/middlewares/authenticate.ts`, `tests/helpers/factories.ts`
- Modify: `src/app.ts` (mount `/api/auth`)
- Test: `tests/unit/authenticate.test.ts`, `tests/integration/auth.service.test.ts`, `tests/api/auth.test.ts`

**Interfaces:**
- Consumes: Task 3's `User`, `hashPassword`, `verifyPassword`, `signToken` and `verifyToken`.
- Produces:
  - `register(input: { username; email; password }): Promise<{ user: PublicUser; token: string }>`
  - `login(input: { email; password }): Promise<{ user: PublicUser; token: string }>`
  - `authenticate: RequestHandler`, which sets `req.user: AuthUser` or calls `next(unauthorized())`
  - Routes:
    - `POST /api/auth/register` → 201
    - `POST /api/auth/login` → 200
    - `GET /api/auth/me` → 200 `PublicUser` (needs `authenticate`)
  - Factories:
    - `createUser(overrides?: Partial<{username;email;password;role}>): Promise<{ user: PublicUser; token: string; password: string }>` — fields are unique per call
    - `authHeader(token: string): { Authorization: string }`

- [ ] **Step 1: Write the failing tests.**
  - **Unit (`authenticate`; stub `User.findById` with `jest.spyOn`):**
    - No header → 401.
    - `'Token abc'` (no Bearer) → 401.
    - A valid token for an id that `findById` returns null for → 401.
    - A valid token for an existing user → `req.user` equals `{id, role, username}` and `next()` is called with no argument.
  - **Integration:**
    - `register` returns a user with `role:'user'` and a token whose `sub` is the user id.
    - `login` with the wrong password rejects with 401 and the message `'Invalid email or password'`.
    - `login` with an unknown email rejects with the **same** status and message.
    - Login is case-insensitive on email.
  - **API:**
    - Register → 201 `{user, token}`, and `user` has no `passwordHash`.
    - Register with `role:'admin'` in the body → 400 `VALIDATION_ERROR` (strict schema; Review Focus #2).
    - A duplicate username → 409.
    - A password of 7 chars → 400.
    - An invalid email → 400.
    - `/auth/me` without a token → 401.
    - `/auth/me` with a token → 200 with that user's username.
    - `/auth/me` after the user is deleted from the DB → 401 (Review Focus #5).

- [ ] **Step 2: Run `npx jest auth authenticate`.** Expected: FAIL.

- [ ] **Step 3: Implement the schemas, service, controller, routes and middleware.**
  - Schemas: `registerSchema = z.object({...}).strict()` and `loginSchema` (also `.strict()`).
  - The controller only calls the service and sends the response.

- [ ] **Step 4: Run `npm test`.** Expected: PASS.

- [ ] **Step 5: Commit.** `feat: register/login/me with JWT authentication`

---

### Task 5: Authorization and admin user management

**Files:**
- Create: `src/middlewares/requireRole.ts`, `src/utils/permissions.ts`, `src/modules/users/users.schemas.ts`, `users.service.ts`, `users.controller.ts`, `users.routes.ts`, `scripts/seed-admin.ts`
- Modify: `src/app.ts` (mount `/api/users`)
- Test: `tests/unit/permissions.test.ts`, `tests/unit/requireRole.test.ts`, `tests/integration/users.service.test.ts`, `tests/api/users.test.ts`

**Interfaces:**
- Consumes: `authenticate`, `User`, `paginationSchema`, `toPaginated` and `objectIdParam`.
- Produces:
  - `requireRole(...roles: Role[]): RequestHandler`, which returns 403 `FORBIDDEN` if `req.user.role` isn't listed
  - `canModify(actor: AuthUser, ownerId: string | Types.ObjectId): boolean`, which is true when `actor.role === 'admin'` or `actor.id === String(ownerId)`
  - `listUsers(q: { page; limit }): Promise<Paginated<PublicUser>>`
  - `getUserById(id: string): Promise<PublicUser>` (404 if missing)
  - `updateUserRole(actor: AuthUser, targetId: string, role: Role): Promise<PublicUser>`
  - `deleteUser(actor: AuthUser, targetId: string): Promise<void>`. In this task it only deletes the user; Task 11 extends it to cascade reviews.
  - Routes (every one uses `authenticate` and `requireRole('admin')`):
    - `GET /api/users`
    - `GET /api/users/:id`
    - `PATCH /api/users/:id/role` with body `{ role }`
    - `DELETE /api/users/:id` → 204
  - `scripts/seed-admin.ts`: creates the user from `ADMIN_*` env vars with role `admin`, or promotes it if it already exists. It is idempotent.

- [ ] **Step 1: Write the failing tests.**
  - **Unit:**
    - `canModify({id:'a',role:'user'},'a')` is true.
    - `canModify({id:'a',role:'user'},'b')` is false.
    - `canModify({id:'a',role:'admin'},'b')` is true.
    - `requireRole('admin')` with a user role → next(AppError 403).
  - **Integration:**
    - `updateUserRole(admin, admin.id, 'user')` → 400 (self-demotion).
    - `deleteUser(admin, admin.id)` → 400.
    - `updateUserRole` on a missing id → 404.
  - **API:**
    - A regular user calling `GET /api/users` → 403.
    - Anonymous → 401.
    - An admin → 200 Paginated, with no `passwordHash` in any item.
    - After an admin promotes a user, that user's **old token** can immediately call `GET /api/users` → 200 (role read from the DB).
    - `GET /api/users/123` → 400 `INVALID_ID` (Review Focus #1).
    - A token signed with another secret → 401 (Review Focus #5).

- [ ] **Step 2: Run `npx jest users permissions requireRole`.** Expected: FAIL.

- [ ] **Step 3: Implement the middleware, service, controller, routes and seed script.**

- [ ] **Step 4: Run `npm test`.** Expected: PASS.

- [ ] **Step 5: Commit.** `feat: role-based authorization and admin user management`

---

### Task 6: Movie model and CRUD service

**Files:**
- Create: `src/modules/movies/genres.ts`, `movie.model.ts`, `movies.schemas.ts`, `movies.service.ts`
- Test: `tests/unit/movies.schemas.test.ts`, `tests/integration/movies.service.test.ts`

**Interfaces:**
- Consumes: `canModify`, `AppError` factories and `User`.
- Produces:
  - `GENRES` as a `readonly` tuple of the 18 genres in Design Decisions, and `type Genre`
  - `Movie` model with the fields in Design Decisions, a unique index on `{title:1, releaseYear:1}`, indexes on `{averageRating:-1}` and `{updatedAt:-1}` (V2 readiness), and the same `toJSON` transform as `User`
  - `createMovieSchema` (strict) and `updateMovieSchema = createMovieSchema.partial().strict()`, refined so it needs at least one key
  - `type MovieDTO`
  - `createMovie(input: CreateMovieInput, actor: AuthUser): Promise<MovieDTO>`
  - `getMovieById(id: string): Promise<MovieDTO>` (404)
  - `updateMovie(id: string, patch: UpdateMovieInput, actor: AuthUser): Promise<MovieDTO>` (404, 403)
  - `deleteMovie(id: string, actor: AuthUser): Promise<void>` (404, 403). In this task it deletes only the movie; Task 9 adds the review cascade.
  - `seedMovie(owner: AuthUser, overrides?: Partial<CreateMovieInput>): Promise<MovieDTO>` exported from `tests/helpers/factories.ts` (named `seed*` so it never collides with the service function `createMovie`)

- [ ] **Step 1: Write the failing tests.**
  - **Unit (schemas):**
    - A valid movie parses.
    - `releaseYear: 1800` fails.
    - `releaseYear: currentYear+6` fails.
    - `genres: []` fails.
    - `genres: ['Bollywood']` fails.
    - An extra key `reviewCount` fails (Review Focus #2).
    - `updateMovieSchema.parse({})` fails.
    - The title is trimmed.
  - **Integration:**
    - `createMovie` sets `createdBy` to `actor.id`, `reviewCount: 0` and `averageRating: 0`.
    - A duplicate `{title, releaseYear}` → 409.
    - `updateMovie` by a non-owner user → 403, and the DB is unchanged.
    - `updateMovie` by the owner → the updated fields come back.
    - `updateMovie` by an admin → OK.
    - `deleteMovie` on a missing id → 404.

- [ ] **Step 2: Run `npx jest movies`.** Expected: FAIL.

- [ ] **Step 3: Implement the model, schemas and service.** The ownership check is `canModify(actor, movie.createdBy)`; if it is false, throw `forbidden()`.

- [ ] **Step 4: Run `npx jest movies`.** Expected: PASS.

- [ ] **Step 5: Commit.** `feat: movie model, validation schemas and CRUD service`

---

### Task 7: Movie routes

**Files:**
- Create: `src/modules/movies/movies.controller.ts`, `movies.routes.ts`
- Modify: `src/app.ts` (mount `/api/movies`)
- Test: `tests/api/movies.crud.test.ts`

**Interfaces:**
- Consumes: Task 6's service and schemas, plus `authenticate`, `validate` and `objectIdParam`.
- Produces:
  - `POST /api/movies` (auth) → 201
  - `GET /api/movies/:id` → 200 `MovieDTO`, which includes `reviewCount` and `averageRating`
  - `PATCH /api/movies/:id` (auth) → 200
  - `DELETE /api/movies/:id` (auth) → 204
  - `movieRouter`, exported so Task 10 can nest reviews under it

- [ ] **Step 1: Write the failing API tests.**
  - Anonymous POST → 401.
  - A user's POST → 201, with `createdBy` equal to the user id and `reviewCount === 0`.
  - A POST with `averageRating: 9` in the body → 400 (Review Focus #2).
  - `GET /api/movies/:id` → 200, and the body has `id`, `title`, `reviewCount` and `averageRating`.
  - `GET /api/movies/123` → 400 `INVALID_ID` (Review Focus #1).
  - `GET` with a valid but unknown ObjectId → 404.
  - A PATCH by another user → 403.
  - A PATCH by the owner → 200.
  - A DELETE by an admin → 204, followed by a GET → 404.
  - A malformed JSON body (`'{bad'` with `Content-Type: application/json`) → 400.

- [ ] **Step 2: Run `npx jest tests/api/movies.crud`.** Expected: FAIL (404s).

- [ ] **Step 3: Implement the controller and routes.**

- [ ] **Step 4: Run `npm test`.** Expected: PASS.

- [ ] **Step 5: Commit.** `feat: movie CRUD endpoints with ownership checks`

---

### Task 8: Movie search, filtering, sorting and pagination

**Files:**
- Modify: `src/modules/movies/movies.schemas.ts` (add `movieQuerySchema`), `movies.service.ts` (add `listMovies`), `movies.routes.ts` (add `GET /`)
- Test: `tests/integration/movies.search.test.ts`, `tests/api/movies.search.test.ts`

**Interfaces:**
- Produces:
  - `movieQuerySchema`: strict, with the parameters listed in Design Decisions and the pagination defaults
  - `buildMovieFilter(q: MovieQuery): FilterQuery<MovieDoc>`, exported, pure (no DB), so v2 can add semantic search next to it
  - `listMovies(q: MovieQuery): Promise<Paginated<MovieDTO>>`
  - `GET /api/movies` → 200 Paginated

- [ ] **Step 1: Write the failing tests.**
  - **Unit (`buildMovieFilter`):**
    - `{}` → `{}`.
    - `{title:'a.b'}` → `{ title: { $regex: 'a\\.b', $options: 'i' } }`.
    - `{genre:'Crime', year:1995, minRating:7}` → `{ genres: 'Crime', releaseYear: 1995, averageRating: { $gte: 7 } }`.
  - Seed these movies:
    - "The Matrix" (1999, Sci-Fi/Action, Wachowski, Keanu Reeves)
    - "Matrix Reloaded" (2003)
    - "Inception" (2010, Christopher Nolan)
    - "Heat" (1995, Crime)

    Then set `averageRating` directly to 8.7, 7.2, 8.8 and 0.
  - **Integration:**
    - `title:'matrix'` → 2 results.
    - `genre:'Crime'` → only Heat.
    - `actor:'keanu'` → The Matrix.
    - `director:'nolan'` → Inception.
    - `year:2010` → Inception.
    - `minRating:8` → Matrix and Inception.
    - `sort:'-averageRating'` → the first is Inception.
    - `limit:2,page:2` → `data.length === 2`, `total === 4` and `totalPages === 2`.
    - `title:'('` → 0 results with no throw.
    - `title:'.*'` → 0 results (Review Focus #4).
  - **API:**
    - `GET /api/movies?title=(` → 200.
    - `?limit=1000` → 400.
    - `?sort=password` → 400.
    - `?foo=1` → 400.
    - `?genre=Crime&page=1` → 200 Paginated shape.

- [ ] **Step 2: Run `npx jest movies.search`.** Expected: FAIL.

- [ ] **Step 3: Implement `buildMovieFilter` and `listMovies`.**
  - `buildMovieFilter` builds the filter: `title`, `director` and `actor` become `{$regex: escapeRegex(v), $options:'i'}`. For `actor`, apply it to the `actors` array field.
  - Run `countDocuments(filter)` and `find(filter).sort(...).skip((page-1)*limit).limit(limit)` in parallel.
  - Add the secondary sort `_id` so pagination is stable.

- [ ] **Step 4: Run `npm test`.** Expected: PASS.

- [ ] **Step 5: Commit.** `feat: movie search, filters, sorting and pagination`

---

### Task 9: Review model, review service and rating recalculation

**Files:**
- Create: `src/modules/reviews/review.model.ts`, `reviews.schemas.ts`, `reviews.service.ts`
- Modify: `src/modules/movies/movies.service.ts` (`deleteMovie` cascades), `tests/helpers/factories.ts` (`seedReview(movieId, actor, rating, text?)`)
- Test: `tests/unit/reviews.schemas.test.ts`, `tests/integration/reviews.service.test.ts`

**Interfaces:**
- Consumes: `Movie`, `canModify` and the AppError factories.
- Produces:
  - `Review` model: unique index `{movie:1, user:1}`, indexes `{movie:1, createdAt:-1}` and `{movie:1, updatedAt:-1}` (V2 readiness)
  - `createReviewSchema` (strict: `rating` int 1–10, `text` 1–2000 trimmed) and `updateReviewSchema` (partial, strict, at least one key)
  - `type ReviewDTO = { id; movie: string; user: { id; username }; rating; text; createdAt; updatedAt }`
  - `recalculateMovieRating(movieId: string): Promise<{ reviewCount: number; averageRating: number }>`
  - `createReview(movieId: string, input, actor: AuthUser): Promise<ReviewDTO>` (404 if no movie, 409 if a duplicate)
  - `listReviewsForMovie(movieId: string, q: {page; limit}): Promise<Paginated<ReviewDTO>>` (404 if no movie)
  - `getReviewById(id: string): Promise<ReviewDTO>`
  - `updateReview(id: string, patch, actor: AuthUser): Promise<ReviewDTO>`. Author only, so an admin gets 403.
  - `deleteReview(id: string, actor: AuthUser): Promise<void>`. Allowed for the author or an admin.
  - `deleteReviewsByMovie(movieId: string): Promise<void>`

- [ ] **Step 1: Write the failing tests.**
  - **Unit:**
    - `rating: 0` fails.
    - `rating: 11` fails.
    - `rating: 7.5` fails.
    - `text: '   '` fails.
    - An extra `user` key fails.
  - **Integration (rating arithmetic; Review Focus #3):**
    - Reviews rated 8, 9 and 6 from 3 users → the movie has `reviewCount 3` and `averageRating 7.7`.
    - Update the 6 to 10 → `9`.
    - Delete one 9 → `reviewCount 2`, `averageRating 9` (from 8 and 10).
    - Delete all → `0` and `0`.
    - The same user reviewing twice → 409, and the count is unchanged.
    - Reviewing a missing movie → 404.
    - An admin calling `updateReview` on another user's review → 403.
    - An admin calling `deleteReview` on it → OK.
    - `deleteMovie` → `Review.countDocuments({movie})` is 0.
    - `listReviewsForMovie` → newest first, with `user.username` populated and no email.

- [ ] **Step 2: Run `npx jest reviews`.** Expected: FAIL.

- [ ] **Step 3: Implement the model, schemas and service.**
  - Implement `recalculateMovieRating` with this aggregate:
    ```ts
    const [agg] = await Review.aggregate([
      { $match: { movie: new Types.ObjectId(movieId) } },
      { $group: { _id: null, count: { $sum: 1 }, avg: { $avg: '$rating' } } },
    ]);
    const reviewCount = agg?.count ?? 0;
    const averageRating = agg ? Math.round(agg.avg * 10) / 10 : 0;
    await Movie.updateOne({ _id: movieId }, { reviewCount, averageRating });
    ```
  - Call it after every review create, update and delete.

- [ ] **Step 4: Run `npm test`.** Expected: PASS.

- [ ] **Step 5: Commit.** `feat: reviews with one-per-user rule and recalculated movie ratings`

---

### Task 10: Review routes

**Files:**
- Create: `src/modules/reviews/reviews.controller.ts`, `reviews.routes.ts`
- Modify: `src/modules/movies/movies.routes.ts` (nest the reviews), `src/app.ts` (mount `/api/reviews`)
- Test: `tests/api/reviews.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/movies/:movieId/reviews` → 200 Paginated
  - `POST /api/movies/:movieId/reviews` (auth) → 201
  - `GET /api/reviews/:id` → 200
  - `PATCH /api/reviews/:id` (auth) → 200
  - `DELETE /api/reviews/:id` (auth) → 204

- [ ] **Step 1: Write the failing API tests.**
  - An anonymous POST → 401.
  - A user's POST → 201, and then `GET /api/movies/:id` shows `reviewCount: 1` and `averageRating` equal to that rating. This is the PDF's "show the review count on the movie" requirement.
  - A second POST by the same user → 409.
  - A POST with `movie` or `user` in the body → 400 (Review Focus #2).
  - A POST to `/api/movies/abc/reviews` → 400 `INVALID_ID`.
  - A PATCH by another user → 403.
  - A PATCH by an admin → 403.
  - A DELETE by an admin → 204, and the movie's `reviewCount` goes back to 0.
  - A GET of the list → Paginated, with `data[0].user.username` set.

- [ ] **Step 2: Run `npx jest tests/api/reviews`.** Expected: FAIL.

- [ ] **Step 3: Implement the controller and routes.** Use `Router({ mergeParams: true })` for the nested router.

- [ ] **Step 4: Run `npm test`.** Expected: PASS.

- [ ] **Step 5: Commit.** `feat: review endpoints nested under movies`

---

### Task 11: User deletion cascade

**Files:**
- Modify: `src/modules/users/users.service.ts` (`deleteUser`)
- Test: `tests/integration/users.cascade.test.ts`

**Interfaces:**
- Consumes: `Review` and `recalculateMovieRating`.

- [ ] **Step 1: Write the failing test** (Review Focus #3).
  - User A rates movie M 10, and user B rates it 4 → `averageRating 7`.
  - The admin deletes A → M has `reviewCount 1` and `averageRating 4`, and M itself still exists even if A created it.
  - A's token → 401 on `/auth/me`.

- [ ] **Step 2: Run the test.** Expected: FAIL (still 2 reviews and avg 7).

- [ ] **Step 3: Implement the cascade.**
  1. Collect the distinct `movie` ids from A's reviews.
  2. `deleteMany` A's reviews.
  3. Run `recalculateMovieRating` on each of those movies.
  4. Delete the user.

- [ ] **Step 4: Run `npm test`.** Expected: PASS.

- [ ] **Step 5: Commit.** `feat: cascade review cleanup when a user is deleted`

---

### Task 12: Swagger documentation

**Files:**
- Create: `src/docs/swagger.ts`
- Modify: every `*.routes.ts` (add `@openapi` JSDoc blocks), `src/app.ts` (mount `/api-docs` and `/api-docs.json`)
- Test: `tests/api/docs.test.ts`

**Interfaces:**
- Produces:
  - `swaggerSpec`: OpenAPI 3.0.3, with `info.title: 'Movie Reviews API'`, `servers: [{url:'/'}]`
  - A `bearerAuth` security scheme (http/bearer/JWT)
  - Component schemas: `User`, `Movie`, `MovieInput`, `Review`, `ReviewInput`, `Error`, `Paginated*`
  - `apis: ['src/modules/**/*.routes.ts']`. When running from `dist`, it also globs `dist/**/*.routes.js`.

- [ ] **Step 1: Write the failing test.**
  - `GET /api-docs.json` → 200, `openapi` starts with `'3.'`, and `paths` contains **every** route path exactly as Swagger writes it:
    - `/api/auth/register`
    - `/api/auth/login`
    - `/api/auth/me`
    - `/api/users`
    - `/api/users/{id}`
    - `/api/users/{id}/role`
    - `/api/movies`
    - `/api/movies/{id}`
    - `/api/movies/{movieId}/reviews`
    - `/api/reviews/{id}`
  - Every non-GET operation except register and login has a `security` entry that includes `bearerAuth`.
  - `GET /api-docs/` → 200, with HTML containing `swagger-ui`.

- [ ] **Step 2: Run `npx jest tests/api/docs`.** Expected: FAIL.

- [ ] **Step 3: Write the spec setup and the JSDoc blocks.**
  - Each operation documents its summary, tag, parameters (including every query param from Task 8), request body `$ref`, and responses. Responses cover each status that route's API tests check (201/200/204/400/401/403/404/409), all referencing `Error`.
  - Add one example body per input schema so "Try it out" works out of the box.

- [ ] **Step 4: Run `npm test`.** Expected: PASS. Then check by hand: run `npm run dev`, open `http://localhost:3000/api-docs`, use Authorize with a token from login, and create a movie.

- [ ] **Step 5: Commit.** `docs: Swagger/OpenAPI documentation for all endpoints`

---

### Task 13: Seed data, README, CI and submission package

**Files:**
- Create: `scripts/seed-sample.ts`, `README.md`, `.github/workflows/ci.yml`
- Outside the repo: `hw1/submission.md` (names, IDs and links; this is what gets submitted)

- [ ] **Step 1: Write `seed-sample.ts`.** It creates 3 users (one admin), 8 movies and about 15 reviews, built through the services so the ratings are recalculated. It wipes the collections first, but **only** if `NODE_ENV !== 'production'`. Run `npm run seed:sample` against local `mongod`. Expected: it prints counts, and `GET /api/movies?sort=-averageRating` shows non-zero ratings.

- [ ] **Step 2: Write `ci.yml`.** On push and PR, Node 20: `npm ci`, `npm run build`, `npm test`.

- [ ] **Step 3: Write `README.md`** with these sections:
  - Overview
  - Tech stack
  - Setup (`cp .env.example .env`, `npm i`, `npm run seed:admin`, `npm run dev`)
  - Scripts
  - Project structure (the tree above)
  - API summary table (method, path, auth, description)
  - **Design Decisions**, copied from this plan
  - **Roadmap (v2):** AI review summaries and smarter search, plus the V2 readiness points that prepare for them
  - Testing strategy: the three layers, how to run each, and a coverage screenshot or summary
  - The Swagger link

- [ ] **Step 4: Verify the whole build from scratch.** Run `rm -rf node_modules dist && npm ci && npm run build && npm run test:coverage`. Expected: every test passes, and line coverage is ≥ 85% on `src/` (excluding `server.ts` and `docs/`).

- [ ] **Step 5: Publish to GitHub.**
  - Run `gh repo create movie-reviews-api --public --source . --push`, after confirming with the user, because this publishes the code.
  - Check that CI is green on GitHub.
  - Make sure both partners have commits in the history; the PDF requires pair work.

- [ ] **Step 6: Record the demo video** (about 5 minutes):
  1. `npm test`, showing the unit, integration and API suites passing.
  2. `npm run test:coverage`.
  3. `npm run dev`, then `/api-docs`: register → login → Authorize → create a movie → add a review → GET the movie showing `reviewCount`/`averageRating`.
  4. A second user getting 403 when trying to edit someone else's movie.
  5. The search with filters.

  Upload it as unlisted (YouTube or Drive).

- [ ] **Step 7: Write `hw1/submission.md`.** It holds both students' names and ID numbers, the public repo URL and the video URL. Only one partner submits it.

- [ ] **Step 8: Commit.** `docs: README, seed data, CI workflow`
