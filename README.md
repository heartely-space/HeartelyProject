# Heartely

**Understand. Connect. Grow.**

Heartely is an emotion-first relationship platform for understanding feelings, communicating what matters, reconnecting meaningfully, and growing together. It is not a dating or matchmaking service, surveillance tool, relationship-scoring engine, generic social network, or substitute for professional therapy.

The platform separates what an individual keeps private, what partners mutually choose to share, and what a person chooses to publish to the community. A relationship never becomes a shared login, and private reflections are not shared by default.

## Project status

The repository has migrated from the original Java/Spring backend to a NestJS modular monolith. The React frontend is preserved. The backend foundation, PostgreSQL/Prisma plumbing, database-backed health endpoint, and first authentication milestone are implemented. Authentication has unit tests and PostgreSQL-backed HTTP integration tests; production SMTP delivery, deployment behavior, and the existing production database upgrade remain to be verified. Personal/Couple Space, Community, and messaging APIs are not implemented.

## Technology stack

| Area | Current implementation | Planned |
| --- | --- | --- |
| Frontend | React 18, TypeScript, Vite, React Router | Keep current application; align API behavior as backend modules ship |
| Backend | Node.js, TypeScript, NestJS 11 | REST APIs; WebSocket messaging |
| Database | PostgreSQL 16; Prisma 6 schema/client/migrations | Transactional domain operations and authorization-scoped queries |
| Validation | Global NestJS `ValidationPipe` and authentication DTO validation | DTO validation for domain routes |
| Tests | Jest auth/health unit tests and PostgreSQL-backed auth HTTP tests | Domain authorization, concurrency, migration, and WebSocket suites |
| Containers | Docker Compose for PostgreSQL and Mailpit; backend Dockerfile | CI and production deployment configuration |
| Email, Redis, AI | SMTP email through Nodemailer; no Redis or AI integration | Shared throttling store only if deployment topology requires it |

## High-level architecture

```mermaid
flowchart TD
  FE[React + TypeScript frontend] -->|REST / future WebSocket| API[NestJS backend]
  API --> AUTH[Authentication]
  API --> PERSONAL[Personal Space]
  API --> COUPLE[Couple Space]
  API --> COMMUNITY[Heartely Community]
  API --> MESSAGING[Messaging]
  AUTH --> DB[(PostgreSQL)]
  PERSONAL --> DB
  COUPLE --> DB
  COMMUNITY --> DB
  MESSAGING --> DB
```

The backend is one deployable modular monolith. PostgreSQL is the durable source of truth. Redis, a message broker, and separate AI services are not required for the current foundation.

## Three environments and permission boundaries

### Personal Space

Personal Space belongs to one user and remains independent of relationship status. It is intended for profiles, preferences, check-ins, private reflections, saved drafts, and account settings. Personal resources are owned by their user and must be queried by authenticated owner ID. A partner cannot read them merely by sharing a Couple Space. In the present scaffold, the schema contains `PersonalReflection`, but its APIs and ownership guards are not implemented.

### Couple Space

A Couple Space is a shared environment for two separate accounts, not a shared identity. Shared records reference one Couple Space and are intended to be readable only by its active members while the space is active. Termination is designed as irreversible: memberships and outstanding invitations are revoked, the space cannot be reactivated, and each personal account remains usable. The database schema and migration encode lifecycle status, a two-active-member ceiling, and a database guard against reactivation. Transactional pairing, termination services, and request-time membership authorization are not yet implemented; the schema alone does not make those API flows production-ready.

### Heartely Community

The community is for stories a user chooses to publish. Draft ownership, publication status, moderation, and anonymous public responses must be enforced independently from private and couple data. Existing story-related records are retained in the schema, but the new NestJS community endpoints and their visibility/ownership policies have not yet been implemented.

## Registration and authentication

The first authentication milestone is implemented as NestJS `AuthModule` routes backed by PostgreSQL. Registration normalizes email addresses, hashes passwords with Argon2id, stores an expiring single-use email-verification token hash, and sends a verification link. Login requires a verified, active account. The server issues a cryptographically random session token in an HttpOnly cookie and stores only its hash; session records can be revoked. Password recovery uses expiring, one-time token hashes and revokes all active sessions after a successful reset.

Browser requests include cookies. Authenticated state is restored from `GET /api/v1/auth/me`; the frontend keeps the synchronizer CSRF token in memory and sends it in `X-CSRF-Token` for logout. Unsafe auth requests require the exact configured frontend Origin (or a matching Referer when Origin is absent). Cookies use `SameSite=Lax`, `HttpOnly`, path `/api/v1`, and `Secure` in production. Keep the frontend and API same-site in production unless the cookie/CORS deployment strategy is deliberately changed. Long-lived credentials are never stored in `localStorage`.

Verification and reset tokens arrive in the email link URL fragment, which is not sent to the frontend web server; the SPA removes the fragment from browser history on page load and retains the token only in component memory while the user confirms the action. Previously issued query-string links are also accepted and scrubbed on page load.

```mermaid
flowchart LR
  A[Register] --> B[Verify email]
  B --> C[Login]
  C --> D[Create server-side session]
  D --> E[Authenticated request]
  E --> F[Authorize resource ownership or membership]
  D --> G[Logout or revoke session]
  C --> H[Generic password recovery request]
  H --> I[Single-use expiring reset token]
```

Email delivery requires an SMTP server. Local development can use the included Mailpit service. Registration and recovery use generic responses; failed email delivery is logged without logging tokens. The server-side session and CSRF mechanisms protect authentication endpoints only; no Personal, Couple, or Community resource authorization has been implemented.

## Couple invitation and pairing

The schema supports pending Couple Spaces, memberships, and invitations whose unique credential field is a token hash. The invitation flow itself is not implemented. Planned behavior: the inviter must be verified and eligible; a high-entropy token is generated and only its hash is stored; the invitee authenticates separately, validates and explicitly accepts; the inviter’s confirmation is supported if product policy requires it; and one database transaction activates the Couple Space and exactly two memberships while consuming the invitation.

```mermaid
flowchart TD
  A[Verified User A requests invitation] --> B[Create pending Couple Space and invitation]
  B --> C[Generate high-entropy token; store hash]
  C --> D[User A shares token]
  D --> E[User B authenticates and submits token]
  E --> F{Valid, unexpired, unused, eligible?}
  F -- No --> G[Generic rejection; rate limit attempts]
  F -- Yes --> H[User B explicitly confirms]
  H --> I[Transactional membership and activation]
  I --> J[Consume invitation]
  J --> K[Authorize only active members of active space]
```

## Couple termination

Termination must revoke access immediately and must not delete personal accounts or private reflections. The migration contains a PostgreSQL trigger preventing `TERMINATED` from reverting to another state; it does not yet implement the transactional service, revoke invitations/memberships, or disconnect WebSockets.

```mermaid
sequenceDiagram
  actor Partner
  participant API as NestJS API
  participant DB as PostgreSQL
  participant WS as Future WebSocket gateway
  Partner->>API: Authenticated leave request
  API->>DB: Verify active membership and terminate in transaction
  DB-->>API: Record terminator and timestamp
  API->>DB: Revoke both memberships and outstanding invitations
  API->>WS: Future session/room authorization revocation
  API-->>Partner: Access revoked; account remains active
  Note over DB: Shared-data retention is separate from access revocation; policy is pending approval
```

Shared content is not automatically deleted by this foundation. Retention, deletion, and backup-expiry rules remain to be approved and documented before production.

## Authorization matrix

This table records intended policy; feature enforcement is pending unless an endpoint is listed under [API](#api).

| Resource | Read | Create | Modify | Delete |
| --- | --- | --- | --- | --- |
| Personal reflections | Owner only | Owner only | Owner only | Owner only |
| Couple messages | Active members of active Couple Space | Active members only | Not available initially | Retention policy / authorized process |
| Shared activities | Active members of active Couple Space | Active members only | Active members only | Active members, subject to policy |
| Shared memories | Active members of active Couple Space | Active members only | Active members only | Active members, subject to policy |
| Public stories | Public only when published and allowed by moderation | Authenticated author | Author for own drafts; moderation for review | Author or authorized moderation |
| Private story drafts | Author only; authorized moderation only under defined policy | Authenticated author | Author only | Author or authorized moderation |
| Account settings | Account owner | Account owner | Account owner | Account owner request subject to retention policy |

UUIDs are identifiers, not authorization. Every sensitive handler must perform server-side ownership or membership checks.

## Directory structure

The backend keeps the existing `Backend/` location and maps the requested module boundaries to NestJS. The current foundation tree is:

```text
.
├── Backend/
│   ├── src/
│   │   ├── common/filters/
│   │   ├── modules/
│   │   │   ├── audit/
│   │   │   ├── auth/
│   │   │   ├── check-ins/
│   │   │   ├── community/
│   │   │   ├── couples/
│   │   │   ├── health/
│   │   │   ├── invitations/
│   │   │   ├── messaging/
│   │   │   ├── notifications/
│   │   │   ├── personal/
│   │   │   ├── prisma/
│   │   │   ├── privacy/
│   │   │   ├── reflections/
│   │   │   └── users/
│   │   ├── app.module.ts
│   │   └── main.ts
│   ├── prisma/
│   │   ├── migrations/
│   │   │   ├── 20261021234500_legacy_baseline/
│   │   │   ├── 20261021235000_platform_foundation/
│   │   │   └── migration_lock.toml
│   │   └── schema.prisma
│   ├── .env.example
│   ├── .dockerignore
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── nest-cli.json
│   ├── package-lock.json
│   ├── package.json
│   ├── tsconfig.build.json
│   └── tsconfig.json
├── Frontend/
│   ├── src/
│   │   ├── App.css
│   │   ├── App.tsx
│   │   ├── api.ts
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   ├── README.md
│   ├── tsconfig*.json
│   └── vite.config.ts
├── .gitignore
├── .vscode/settings.json
├── LICENSE
└── README.md
```

Feature modules currently establish logical boundaries; except for health and Prisma infrastructure, their business logic and controllers are not implemented. Other tracked frontend support files include `vite-env.d.ts` and TypeScript configuration files. The former Java source and Maven files were removed as part of the explicitly approved backend replacement. The original Flyway V1 schema was preserved as the Prisma legacy baseline.

## Database architecture

The Prisma schema maps existing V1 tables (`users`, `check_ins`, `stories`, `comments`, `reactions`, `reports`, `privacy_settings`, and `certificates`) and adds schema/migrations for session and one-time token storage, Couple Spaces and invitations, messages, personal reflections, notifications, and audit events. The authentication migration adds email-verification state and per-session CSRF state.

```mermaid
erDiagram
  USER ||--o{ CHECK_IN : owns
  USER ||--o{ STORY : authors
  STORY ||--o{ COMMENT : has
  STORY ||--o{ REACTION : receives
  USER ||--o{ USER_SESSION : holds
  USER ||--o{ PERSONAL_REFLECTION : owns
  USER ||--o{ COUPLE_MEMBER : joins
  COUPLE_SPACE ||--o{ COUPLE_MEMBER : contains
  COUPLE_SPACE ||--o{ COUPLE_INVITATION : issues
  COUPLE_SPACE ||--o{ MESSAGE : stores
  USER ||--o{ MESSAGE : sends
  USER ||--o{ NOTIFICATION : receives
  USER ||--o{ AUDIT_EVENT : performs
```

Prisma schema validation has passed. All migrations have also been deployed and checked on the separate `heartely_auth_test` PostgreSQL database used for integration tests. This does not verify an existing production database. On a truly fresh database, `npm run prisma:migrate:deploy` applies the legacy baseline and subsequent additive migrations. For an existing database already at the original Flyway V1 schema, first confirm its schema matches the baseline, take and test a backup, then run:

```sh
npx prisma migrate resolve --applied 20261021234500_legacy_baseline
npm run prisma:migrate:deploy
```

Do not run the legacy baseline against an already-populated database. If its schema differs from V1, stop and reconcile before marking the migration applied. No database reset is part of setup.

## API

Implemented routes:

| Method | Path | Authentication | Behavior |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | None | Executes a PostgreSQL `SELECT 1`; returns service/database health |
| `POST` | `/api/v1/auth/register` | None | Create an account and send email verification (accepted response is generic) |
| `POST` | `/api/v1/auth/verification/verify` | None | Consume a valid, unexpired verification token |
| `POST` | `/api/v1/auth/verification/resend` | None | Request a new verification email (generic response) |
| `POST` | `/api/v1/auth/login` | None | Verify credentials and issue a server-side session cookie |
| `POST` | `/api/v1/auth/logout` | Session + CSRF | Revoke the current session and clear the cookie |
| `GET` | `/api/v1/auth/me` | Session | Return the current public user |
| `GET` | `/api/v1/auth/csrf` | Session | Return the session-bound CSRF token |
| `POST` | `/api/v1/auth/password/forgot` | None | Send a reset link when an eligible account exists (generic response) |
| `POST` | `/api/v1/auth/password/reset` | None | Consume a reset token, change password, and revoke sessions |

Sensitive endpoints have per-route throttles in addition to the global in-process throttle. The existing frontend's legacy check-in, story, report, privacy, and certificate endpoints remain unavailable; only authentication has been integrated.

```sh
curl http://localhost:8080/api/v1/health
```

## Local development

Prerequisites: Node.js 22+, npm, Docker with Compose, and PostgreSQL 16 (Compose provides the database).

```sh
cd Backend
cp .env.example .env
npm ci
docker compose up -d postgres mailpit
npm run prisma:generate
npm run prisma:migrate:deploy
npm run dev
```

The backend listens on `http://localhost:8080`; health is at `GET /api/v1/health`. Open Mailpit at `http://localhost:8025` to view verification and password-reset emails. For a fresh local database, deploy migrations in timestamp order. For a pre-existing V1 database, first use the baseline procedure described above.

Useful commands:

```sh
npm run build
npm run dev
npm test
npm run prisma:generate
npm run prisma:migrate:dev
npm run prisma:migrate:status
npm run prisma:studio
```

The Vite frontend uses `npm run dev` in `Frontend/`; it expects the API base URL in `Frontend/.env.example`. Auth pages are integrated for registration, email verification/resend, login, logout, session restoration, and forgot/reset password. The verification and reset links return to the frontend routes. Existing landing-page design and non-auth application screens are retained.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | No | `development`, `test`, or `production`; defaults to `development` |
| `APP_PORT` | No | Backend port; defaults to `8080` |
| `DATABASE_URL` | Yes | PostgreSQL connection URL |
| `FRONTEND_ORIGIN` | Yes in production | Exact allowed browser origin; defaults to local Vite origin |
| `FRONTEND_URL` | Yes in production | Frontend base URL for verification and reset links |
| `SESSION_TTL_MS` | No | Session/cookie lifetime; defaults to 7 days |
| `EMAIL_VERIFICATION_TTL_HOURS` | No | Verification link lifetime; defaults to 24 hours |
| `PASSWORD_RESET_TTL_MINUTES` | No | Password-reset link lifetime; defaults to 30 minutes |
| `SMTP_HOST` | Yes in production | SMTP server host; local default is `localhost` |
| `SMTP_PORT` | No | SMTP server port; local default is Mailpit port `1025` |
| `SMTP_SECURE` | Yes in production | Whether SMTP transport uses TLS |
| `SMTP_USER`, `SMTP_PASSWORD` | Optional pair | SMTP authentication; provide both or neither |
| `EMAIL_FROM` | Yes in production | Valid sender email address |

Copy `Backend/.env.example` for local development. The example database credentials are development-only. Production configuration requires the frontend URLs, SMTP host/from address, and explicit SMTP TLS setting. Never commit production credentials; inject them through the deployment secret manager.

## Testing

Jest is configured through the backend package scripts. Auth unit tests cover registration, token invalid/expired/reuse cases, session handling, and password recovery. PostgreSQL-backed HTTP tests cover registration/duplicate input, email verification, login, cookie/session behavior, CSRF logout, generic password recovery, reset/reuse, and session revocation. They require an isolated database with migrations applied; set both `DATABASE_URL` and `TEST_DATABASE_URL` to that database before running:

```sh
cd Backend
TEST_DATABASE_URL='postgresql://USER@localhost:5432/heartely_auth_test?schema=public' \
DATABASE_URL='postgresql://USER@localhost:5432/heartely_auth_test?schema=public' \
NODE_ENV=test npm run test:e2e
```

The application does not create or reset a test database automatically. Use a dedicated disposable database, not a database containing user data. In the latest local verification, backend unit tests passed (18 tests), PostgreSQL-backed auth tests passed (2 tests), backend/frontend builds passed, Prisma schema validation passed, and migration status was up to date on `heartely_auth_test`. E2E email delivery is mocked; SMTP delivery has not been verified against Mailpit or a production provider. Personal ownership, couple membership/lifecycle concurrency, community visibility/moderation, and WebSocket authorization tests remain future work.

The dependency audit reports three high-severity advisories in the Prisma CLI/config dependency chain (`deepmerge-ts` via `@prisma/config`). The advisory fix requires a Prisma major-version upgrade; the scaffold remains on Prisma 6 pending a deliberate Prisma 7 migration and compatibility validation. Review and resolve this finding before production deployment.

## Security and privacy

- Auth endpoints use DTO validation, exact-origin checks, CSRF validation for logout, generic credential/recovery responses, hashed opaque session/one-time tokens, and Argon2id passwords.
- Rate limiting currently uses in-memory storage; a multi-instance deployment needs a shared limiter or edge-level controls.
- SMTP delivery has not been verified against a production email provider. Generic response bodies do not eliminate all timing-based account-enumeration risk.
- Cookie deployment assumes the frontend and API are same-site; cross-site hosting requires a reviewed cookie, CORS, and CSRF design.
- The health endpoint is not an authenticated data API.
- Personal reflections are modeled with an owner FK; owner-scoped endpoint authorization is pending.
- Session/verification/reset token hashes, expiry, login, revocation, and per-route rate limits are implemented for auth; other invitation flows remain unimplemented.
- Couple membership and irreversible termination have initial DB constraints; transactional application authorization is pending.
- The central error filter returns generic text for unexpected server exceptions.
- Do not include private reflections or couple content in public stories, logs, or anonymous story payloads.
- Apply TLS in production and establish audit, rate-limit, CSRF, dependency scanning, backups, restore tests, and retention controls before public launch.

## Implementation status

- [x] Preserve the existing React/Vite frontend.
- [x] Replace the Java/Spring backend with a NestJS modular-monolith scaffold.
- [x] Add environment validation, global request validation, common exception handling, Prisma lifecycle, and database health check.
- [x] Preserve the original SQL schema as a migration baseline and add the initial platform data models.
- [x] Add a database-level constraint preventing Couple Space reactivation.
- [x] Authentication registration, email verification, browser sessions, logout, recovery/reset, and auth rate limits.
- [x] SMTP email integration and frontend authentication flows.
- [ ] Personal Space endpoints and owner-scoped authorization tests.
- [ ] Invitation acceptance, mutual confirmation policy, transactional pairing, and concurrency tests.
- [ ] Couple termination service, authorization revocation, and retention approval.
- [ ] Community story endpoints, visibility rules, moderation, and anonymous public DTOs.
- [x] Authentication unit and PostgreSQL-backed HTTP integration tests.
- [ ] Remaining domain API, authorization, and security tests.
- [ ] Authenticated WebSocket messaging and termination revocation.
- [x] SMTP email provider integration.
- [ ] Shared rate-limit storage, CI, and production deployment policy.
