# API documentation - Vigilant AI

Base URL: `http://localhost:3000/api/v1` (configurable via `VITE_API_BASE_URL` on the frontend).

## Conventions

- Auth: `Authorization: Bearer <JWT>` on every endpoint except register/login/health.
- Roles: **Administrator**, **Security Analyst**, **Viewer** (see the permission matrix in README).
- Paginated list response: `{ "data": [...], "meta": { "page": 1, "limit": 20, "total": 0, "totalPages": 0 } }`.
- Error response (never stack traces/SQL):
  `{ "statusCode": 400, "error": "Bad Request", "message": "...", "path": "/api/v1/...", "timestamp": "ISO-8601" }`.
- Common status codes: 200/201 success, 400 validation/invalid transition, 401 unauthenticated or bad login,
  403 authenticated but role not allowed, 404 not found, 409 conflict (duplicate / already running),
  413 file too large, 415 non-CSV/binary file, 422 invalid AI-side feature input, 500 unexpected,
  502 AI analysis failed (batch marked failed, events kept), 503 AI model not loaded.

A ready-to-use Postman collection lives in `postman/vigilant-ai.postman_collection.json`
(+ `vigilant-ai.postman_environment.json`).

## Health

### GET /health - public - ADDED
Response 200: `{ "status": "ok", "service": "vigilant-ai-backend", "timestamp": "...", "uptimeSeconds": 12 }`.

## Auth

### POST /auth/register - public (rate-limited 20/min)
Body: `{ "email": "...", "fullName": "...", "password": "min 8 chars, letters + digits" }`.
There is **no role field**: sending one is rejected with 400. New accounts are always **Viewer**.
201: `{ "accessToken": "...", "user": { ... } }`. 409 if the email exists.

### POST /auth/login - public (rate-limited 10/min)
Body: `{ "email": "...", "password": "..." }`.
201: `{ "accessToken": "...", "user": { ..., "role": { "id": 1, "name": "Administrator" } } }`.
401 with the generic message `Invalid email or password.` for unknown email, wrong password, or inactive account.

## Users

### GET /users/me - any authenticated role
200: current user profile (never includes `passwordHash`).

### GET /users/assignable - Administrator, Security Analyst - ADDED
200: active Administrators + Security Analysts (for assignment dropdowns).

### GET /users - Administrator only
Query: `page`, `limit`, `search`. 200: paginated users.

### POST /users - Administrator only - ADDED
Body: `{ "email", "fullName", "password", "roleId" }`. 201 created user. 409 duplicate email.

### PATCH /users/:id - Administrator only - ADDED
Body: `{ "fullName"?, "email"? }`. 200 updated user.

### PATCH /users/:id/role - Administrator only
Body: `{ "roleName": "Security Analyst" }` or `{ "roleId": 2 }`.
An Administrator cannot demote themselves; the last active Administrator cannot be demoted (400).

### PATCH /users/:id/status - Administrator only - ADDED
Body: `{ "isActive": false }`. Self-deactivation and last-administrator deactivation are rejected (400).

## Network events

### POST /network-events/upload - Administrator, Security Analyst
Multipart form field `file` (`.csv` only, max `MAX_UPLOAD_SIZE` bytes, default 10 MB).
Required columns: every feature in `dataset-schema.json` plus `Label`; core columns
(`Source IP`, `Destination IP`, `Source Port`, `Destination Port`, `ProtocolName`, `Timestamp`) are optional.
Per-row validation: finite numeric features within range, known label, valid ports/timestamp; invalid rows
are counted and the first 10 reasons returned.
201: `{ "batchId", "fileName", "totalRows", "validRows", "rejectedRows", "rejectionReasons", "analysisStatus": "pending" }`.
400 missing columns/unparseable, 413 too large, 415 binary/wrong type.

### GET /network-events - any authenticated role
Query: `page`, `limit`, `search`, `batchId`, `predictedLabel`, `protocol`, `destinationPort`,
`sourceIp`, `destinationIp`, `dateFrom`, `dateTo`, `sortBy` (`createdAt|eventTimestamp|destinationPort|sourcePort|rowNumber`), `sortDir` (`ASC|DESC`).
200: paginated events, each with `latestPrediction` (or null).

### GET /network-events/batches - any authenticated role - ADDED
Query: `page`, `limit`, `search`. 200: paginated upload batches.

### GET /network-events/batches/:id - any authenticated role - ADDED
200: one batch. 404 if missing.

## Analysis

### POST /analysis/:batchId - Administrator, Security Analyst
Sends stored features to the AI service in chunks; saves predictions atomically per chunk; sets batch
`running -> completed|failed`. 409 if already running, 400 if the batch has no valid events,
502 if the AI service is unavailable/invalid (batch marked `failed`, events kept).
200: `{ "batchId", "status": "completed", "predictionsSaved": N, "analysisStartedAt", "analysisCompletedAt" }`.

### GET /predictions - any authenticated role
Query: `page`, `limit`, `search`, `predictedLabel`, `batchId`, `eventId`, `dateFrom`, `dateTo`.
200: paginated predictions with a compact `event` summary and model name/version.

## Incidents

### POST /incidents - Administrator, Security Analyst
Body: `{ "title", "description"?, "severity": "low|medium|high|critical", "eventId"?, "predictionId"?, "assigneeId"? }`.
201: full incident details (with `currentAssignee`, `assignments`, `comments`).

### GET /incidents - any authenticated role
Query: `page`, `limit`, `search`, `status`, `severity`, `assigneeId`, `dateFrom`, `dateTo`.

### GET /incidents/:id - any authenticated role
200: incident with creator, linked event/prediction, assignment history and comments.

### PATCH /incidents/:id - Administrator, Security Analyst
Body: `{ "title"?, "description"?, "severity"?, "status"? }`.
Status workflow: `open -> investigating -> resolved -> closed`, `reopened` from resolved/closed.
Invalid transitions return 400. `resolvedAt` is set when status becomes `resolved`.

### POST /incidents/:id/assignments - Administrator, Security Analyst
Body: `{ "assigneeId", "note"? }`. Assignee must be an active Administrator/Security Analyst.
Creates an assignment-history row + a notification for the assignee.

### POST /incidents/:id/comments - Administrator, Security Analyst
Body: `{ "body": "..." }`. 201: the created comment (the assignee is notified).

## Notifications - ADDED

### GET /notifications - any authenticated role
Query: `page`, `limit`. 200: `{ data, unreadCount, meta }` for the current user only.

### PATCH /notifications/:id/read - any authenticated role
200: updated notification (404 if it is not yours).

### PATCH /notifications/read-all - any authenticated role
200: `{ "updated": true }`.

## Audit & reports

### GET /audit-logs - Administrator only
Query: `page`, `limit`, `actorId`, `action`, `entityType`, `dateFrom`, `dateTo`.
200: paginated audit records (metadata never contains passwords/tokens).

### GET /reports/summary - any authenticated role
Query (optional): `dateFrom`, `dateTo`.
200: `{ totals: { networkEvents, predictions, threatDetections, totalIncidents, openIncidents, resolvedIncidents, uploadBatches },
threatCategories, originalLabelCounts, incidentsByStatus, incidentsBySeverity, recentEvents, recentBatches, recentActivity }`.

## AI service (internal, http://127.0.0.1:8000) - never called by the browser

### GET /health
200: `{ "status": "ok", "modelLoaded": true|false, "modelStatus": "loaded|model_missing", "modelName", "modelVersion" }`.

### POST /predict
Body: `{ "records": [ { "id": "<event uuid>", "features": { "<feature>": 1.5, ... } } ] }` (max 1000 records).
200: `{ "predictions": [ { "id", "predictedLabel", "confidence" } ], "modelName", "modelVersion", "recordCount", "processingTimeMs" }`.
422 invalid features; 503 `model_missing` when no artifact is loaded.

### GET /schema - ADDED
200: the feature schema JSON written by training (`feature_columns`, `classes`, `core_columns`, ...). 404 before training.
