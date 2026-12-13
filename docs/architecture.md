# Architecture - Vigilant AI

## Overview

Vigilant AI is a three-service monorepo plus PostgreSQL. The browser only ever talks to NestJS.

```
React (5173) -> NestJS REST API (3000, /api/v1) -> PostgreSQL (5432)
AI analysis:  React -> NestJS -> Python FastAPI (8000) -> NestJS -> PostgreSQL -> React
```

- **Frontend (`frontend/`)** - React + Vite. Talks only to NestJS via REST (`VITE_API_BASE_URL`).
  It never talks to PostgreSQL, the AI service, or model files.
- **Backend (`backend/`)** - NestJS (TypeScript). Authentication, authorization, users, CSV uploads,
  event storage, incidents, comments, notifications, audit logs, reports, and the AI-service client.
- **AI service (`ai-service/`)** - FastAPI. Loads one joblib pipeline at startup, validates feature
  records, returns predicted labels + model confidence scores. Internal only (127.0.0.1:8000).
- **PostgreSQL** - users, roles, upload batches, network events, predictions, incidents,
  assignments, comments, notifications, audit logs.

## Data flow: CSV upload -> analysis -> incident

1. Analyst uploads a CSV (`POST /api/v1/network-events/upload`). NestJS validates size/type/headers
   against `dataset-schema.json`, validates every row, creates an `upload_batches` row, and bulk-inserts
   valid rows into `network_events` (`features` JSONB) inside one transaction per chunk.
2. Analyst triggers analysis (`POST /api/v1/analysis/:batchId`). NestJS sets the batch to `running`,
   sends features to FastAPI `POST /predict` in chunks (default 500), validates the response
   (count, ids, labels, confidence range), and saves predictions atomically per chunk.
   If the AI service is unavailable the batch becomes `failed` with `analysis_error`; stored events
   are untouched and can be re-analysed later.
3. Analyst reviews predictions (`GET /predictions`), creates an incident optionally linked to an
   event/prediction, assigns it (assignment history + notification), comments, and moves it through
   `open -> investigating -> resolved -> closed` (`reopened` allowed from resolved/closed).
4. Every security-relevant action writes an `audit_logs` row (actor, action, entity, safe metadata, IP).
   Secrets are never logged.

## Security design

- Email + password login; bcrypt hashes (cost 12); JWT Bearer tokens verified by `JwtStrategy`,
  which reloads the user + role from PostgreSQL on every request (deactivated users are rejected immediately).
- Server-side authorization: `JwtAuthGuard` + `RolesGuard` + `@Roles()` on every controller.
  Public registration always creates a **Viewer** (the DTO has no role field; extra fields are rejected).
- DTO validation everywhere (`ValidationPipe` with whitelist + forbidNonWhitelisted + transform).
- CSV upload: extension + MIME check, byte-size limit enforced before parsing, binary-content rejection,
  header validation against the model schema, per-row numeric/finite/range checks.
- Generic login errors (no user enumeration), http-only-standard error shape (no stack traces/SQL),
  helmet security headers, CORS restricted to `FRONTEND_URL`, rate limiting on auth endpoints
  (`@nestjs/throttler`), secrets only in `.env` files.
- An Administrator cannot demote/deactivate themselves, and the system always keeps at least one
  active Administrator (enforced in `UsersService`).

No automatic IP/device blocking is implemented, and the system does not claim live network monitoring:
this is batch CSV analysis with human review.

## Application rule: suggested incident severity from a prediction

When an analyst creates an incident from a prediction, the UI suggests (but does not force):

| Predicted label | Suggested severity |
| --- | --- |
| DoS | critical |
| Botnet | high |
| Infiltration | high |
| PortScan | medium |
| BENIGN | low |

This mapping (`frontend/src/utils/constants.js` -> `SUGGESTED_SEVERITY_BY_LABEL`) is an application
rule, not model output. The analyst can change the severity before submitting.

## Model confidence wording

`confidence` is the Random Forest's own vote share for the predicted class. It is presented everywhere
as "model confidence" - never as a guaranteed probability that traffic is malicious.
