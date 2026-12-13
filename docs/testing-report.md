# Testing report - Vigilant AI

Strategy and coverage of the automated tests **written** in this delivery. Execution results
(commands actually run + real outcomes) live in `docs/verification-report.md` - read that before
treating anything below as proven.

## Test layers

| Layer | Framework | Location | Needs |
| --- | --- | --- | --- |
| Frontend unit/component | Vitest + React Testing Library (jsdom) | `frontend/src/tests/*.test.jsx` | `npm install` in `frontend/` |
| Backend unit | Jest + ts-jest | `backend/src/**/*.spec.ts` | `npm install` in `backend/` |
| Backend e2e / API | Jest + Supertest against a **real PostgreSQL test database** | `backend/test/app.e2e-spec.ts` | migrations + seed applied to a test DB |
| AI service | Pytest (+ FastAPI TestClient/httpx) | `ai-service/tests/` | `pip install -r requirements.txt`; prediction tests skip until `python -m ml.train` has produced a model |

CI (`.github/workflows/ci.yml`) runs all three layers; the backend job provides a PostgreSQL service
container, runs migrations + seed, then the e2e suite.

## Frontend coverage (`npm test`)

- **Login**: empty-form and malformed-email validation errors; valid submit calls `login` with trimmed credentials.
- **Register**: weak/short password rejected; mismatched confirmation rejected; register not called on invalid input.
- **Route protection**: `ProtectedRoute` redirects anonymous users to login and renders children for authenticated users.
- **Role-aware navigation**: `Sidebar` hides Audit Logs/User Management from a Viewer and shows them to an Administrator.
- **CSV upload**: `validateCsvFile` rejects missing/non-CSV/empty/oversized files; selecting a `.txt` shows the error and disables upload.
- **Incident form**: too-short title blocked; valid title+severity submitted via `onSubmit`.

## Backend coverage

Unit (`npm test`):

- `RolesGuard`: no-metadata allow, listed-role allow, wrong-role 403, missing-user 403.
- Status workflow: open->investigating->resolved->closed allowed; reopened from resolved/closed allowed;
  same-status allowed; closed->investigating and open->reopened rejected (400).
- `RegisterDto`: valid payload passes; short/no-digit passwords and bad emails fail; DTO exposes no role field.
- `NetworkEventsService` CSV validation with in-memory repository doubles (test doubles only, never in app code):
  valid rows stored with counts; unknown label row rejected with reason; missing-column header 400;
  non-numeric feature rejected.
- Schema identity: `backend/.../dataset-schema.json` deep-equals `ai-service/ml/models/feature_schema.json`.

E2E (`npm run test:e2e`, real PostgreSQL) - one flowing scenario:

1. `GET /health` public 200.
2. Registration with a `role` field -> 400 (cannot self-promote to Administrator).
3. Register -> Viewer + token; wrong password -> generic 401 standard error shape; `/users/me` works, anonymous 401.
4. Viewer forbidden (403) from `GET /users`, incident creation, CSV upload.
5. Seed admin logs in, promotes second account to Security Analyst (role change audited).
6. Analyst uploads a 2-row CSV (201, validRows=2), lists events/batches, sees self in `/users/assignable`.
7. Analysis trigger with AI unavailable (or available): batch ends `completed` with 2 predictions xor
   `failed` with events intact and 0 predictions - never partial/corrupt.
8. Incident lifecycle: create (linked event) -> assign (current assignee = analyst) -> comment ->
   invalid transition `open->reopened` rejected 400 -> `investigating` accepted.
9. Notifications contain the assignment; `/reports/summary` totals reflect the DB; Analyst gets 403 on
   `/audit-logs`; Admin audit query finds `incident.created` and contains no password/hash material.

## AI coverage (`python -m pytest`)

- `test_health.py`: `/health` 200 with consistent `modelLoaded`/`modelStatus`; `/schema` serves the schema file or a clear 404.
- `test_prediction.py`: service with a missing artifact reports `model_missing` and refuses to predict;
  (after training) single-record prediction, 3-record batch with in-range confidences, missing feature -> 422,
  non-numeric feature -> 422.
- `test_preprocessing.py`: infinity/non-numeric/missing-column cleaning; **training-path vs service-path
  prediction identity** on the same inputs; `compute_metrics`/`write_evaluation_outputs` produce real
  `metrics.json` + a SYNTHETIC-labeled `evaluation_report.md` in a temp dir (accuracy 0.75 on the fixed 4-row fixture).

## Manual/integration flow (also scripted by the e2e suite)

React -> NestJS -> PostgreSQL and NestJS -> FastAPI -> NestJS -> PostgreSQL are exercised by starting
all three services and following `docs/user-guide.md` with `sample-data/sample-network-events.csv`:
register/login -> upload -> analyse -> predictions -> create incident -> assign -> comment ->
status change -> audit logs -> reports/summary. The Postman collection mirrors every step by hand.
