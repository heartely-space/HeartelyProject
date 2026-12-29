# Heartely Backend (NestJS + Prisma + PostgreSQL)

This folder contains the Heartely NestJS backend and the added API implementations for check-ins, community stories, reactions, comments, reports, and built-in conversation prompts.

## Requirements
- Node.js 22 LTS recommended
- Docker Desktop (for PostgreSQL and Mailpit) or your own PostgreSQL 16 database

## Setup

1. Install dependencies:
   ```bash
   npm ci
   ```
2. Create your environment file:
   ```bash
   cp .env.example .env
   ```
   On Windows PowerShell use `Copy-Item .env.example .env`.
3. Start PostgreSQL and Mailpit:
   ```bash
   docker compose up -d postgres mailpit
   ```
4. Generate Prisma Client and apply migrations:
   ```bash
   npm run prisma:generate
   npm run prisma:migrate:deploy
   ```
5. Start the API:
   ```bash
   npm run start:dev
   ```

API base URL: `http://localhost:8080/api/v1`
Health check: `GET http://localhost:8080/api/v1/health`
Mailpit inbox: `http://localhost:8025`

## Implemented routes

- `GET /api/v1/health`
- Existing authentication routes under `/api/v1/auth/*`
- `GET /api/v1/check-ins` (authenticated)
- `POST /api/v1/check-ins` (authenticated + CSRF)
- `GET /api/v1/stories` (authenticated)
- `POST /api/v1/stories` (authenticated + CSRF)
- `POST /api/v1/stories/:id/reactions` (authenticated + CSRF; toggles reaction)
- `POST /api/v1/stories/:id/comments` (authenticated + CSRF)
- `POST /api/v1/reports` (authenticated + CSRF)
- `POST /api/v1/conversations/guidance` (authenticated + CSRF)

## Frontend connection

Set the frontend `.env` value:

```env
VITE_API_BASE_URL=http://localhost:8080/api/v1
```

The API uses cookie-based sessions. Keep `credentials: 'include'` in the frontend and send the `X-CSRF-Token` header on authenticated write requests.

## Important implementation notes

- Conversation guidance currently returns built-in prompt suggestions. It does not call an AI provider. Add and configure an AI service separately if AI-generated guidance is required.
- Private stories are saved as drafts and are only returned to their author. Public/community stories are published immediately.
- This package has not been run against your production database or SMTP provider. Test locally before deployment.
- Couple pairing, invitation lifecycle, private messaging, notifications, and full privacy workflows remain future implementation work; the existing module placeholders are preserved.
