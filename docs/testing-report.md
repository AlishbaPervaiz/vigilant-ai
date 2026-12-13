# Testing report - Vigilant AI

Strategy, coverage and **latest results** of the automated tests. The commands and outcomes were run on the
developer machine on 12-13 Dec 2026 (see `docs/verification-report.md` for the full environment and the list
of items that are still NOT VERIFIED).

## Latest results

| Layer | Command | Result |
| --- | --- | --- |
| AI service | `cd ai-service; python -m pytest` | 10 passed |
| Backend unit | `cd backend; npm test` | 4 suites, 17 tests passed |
| Backend e2e (real PostgreSQL) | `cd backend; npm run test:e2e` | 12 tests passed |
| Frontend | `cd frontend; npm test` | 3 files, 10 tests passed |
| API smoke script | `scripts/api-smoke-test.ps1` | 44 passed, 0 failed |

Manual browser checks that worked: login, CSV upload (27/27 valid rows), AI analysis, incident creation
(from the Incidents page and from the network event details), role change in User Management.

## Test layers

| Layer | Framework | Location | Needs |
| --- | --- | --- | --- |
| Frontend unit/component | Vitest + React Testing Library (jsdom) | `frontend/src/tests/*.test.jsx` | `npm install` in `frontend/` |
| Backend unit | Jest + ts-jest | `backend/src/**/*.spec.ts` | `npm install` in `backend/` |
| Backend e2e / API | Jest + Supertest against a **real PostgreSQL database** | `backend/test/app.e2e-spec.ts` | migrations + seed applied; PostgreSQL running |
| AI service | Pytest (+ FastAPI TestClient/httpx) | `ai-service/tests/` | `pip install -r requirements.txt`; prediction tests skip until `python -m ml.train` has produced a model |
| API smoke | PowerShell script against the running services | `scripts/api-smoke-test.ps1` | backend, AI service and PostgreSQL running; admin password prompted |

CI (`.github/workflows/ci.yml`) is defined to run the three automated layers; the backend job provides a
PostgreSQL service container, runs migrations + seed, then the e2e suite. The workflow has not been run on
GitHub yet.

## Frontend coverage (`npm test`)

- **Login**: empty-form and malformed-email validation errors; valid submit calls `login` with trimmed credentials.
- **Register**: weak/short password rejected; mismatched confirmation rejected; register not called on invalid input.
- **Route protection**: `ProtectedRoute` redirects anonymous users to login and renders children for authenticated users.
- **Role-aware navigation**: `Sidebar` hides Audit Logs/User Management from a Viewer and shows them to an Administrator.
- **CSV upload**: `validateCsvFile` rejects missing/non-CSV/empty/oversized files; selecting a `.txt` shows the error and disables upload.
- **Incident form**: too-short title blocked; valid title+severity submitted via `onSubmit`.

Notes:
- `src/tests/setup.js` installs an in-memory `localStorage` when `window.localStorage` is missing. This is needed
  on Node v26, where the built-in `localStorage` leaves the jsdom one undefined.
- The `.txt` upload test uses `userEvent.setup({ applyAccept: false })`, because by default user-event drops files
  that do not match the input's `accept` attribute, while a real user can still pick any file.
- There is no automated frontend test yet for the "Create incident from event details" button (checked manually).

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

E2E (`npm run test:e2e`, real PostgreSQL) - one flowing scenario (12 tests):

1. `GET /health` public 200.
2. Registration with a `role` field -> 400 (cannot self-promote to Administrator).
3. Register -> Viewer + token; second account registered; wrong password -> generic 401 in the standard error shape;
   `/users/me` works, anonymous 401.
4. Viewer forbidden (403) from `GET /users`, incident creation, CSV upload.
5. Seed admin logs in, promotes second account to Security Analyst (role change audited).
6. Analyst uploads a CSV, lists events/batches, sees self in `/users/assignable`.
7. Analysis trigger with the AI service unavailable: batch ends `failed`, events kept, no predictions - never
   partial/corrupt.
8. Incident lifecycle: create (linked event) -> assign -> comment -> status change.
9. Notifications, `/reports/summary` and audit logs are database-driven; Analyst gets 403 on `/audit-logs`;
   audit output contains no password/hash material.

## API smoke script (`scripts/api-smoke-test.ps1`)

Runs 44 checks against the live services (default `http://localhost:3000/api/v1`):

- health, admin login, wrong password 401, missing token 401, register with extra `roleId` -> 400, duplicate email;
- role change to Security Analyst **persists** (verified by logging in as that user);
- Viewer gets 403 on audit logs, users, incident creation, analysis and upload; non-CSV upload rejected;
- CSV upload, analysis reaches Completed, predictions and events listed;
- incident create, assign, comment, status change, Analyst can create incidents but not read audit logs;
- notifications, report summary, audit logs present and free of the admin password, test password and JWT strings.

Each run creates two `smoke.*@example.com` test users in the development database.

## AI coverage (`python -m pytest`)

- `test_health.py`: `/health` 200 with consistent `modelLoaded`/`modelStatus`; `/schema` serves the schema file or a clear 404.
- `test_prediction.py`: service with a missing artifact reports `model_missing` and refuses to predict;
  (after training) single-record prediction, 3-record batch with in-range confidences, missing feature -> 422,
  non-numeric feature -> 422.
- `test_preprocessing.py`: infinity/non-numeric/missing-column cleaning; **training-path vs service-path
  prediction identity** on the same inputs; `compute_metrics`/`write_evaluation_outputs` produce real
  `metrics.json` + a SYNTHETIC-labeled `evaluation_report.md` in a temp dir (accuracy 0.75 on the fixed 4-row fixture).

## Known limitations

- The model is a synthetic demo. Its metrics (accuracy 1.0) are not CIC-IDS2017 results.
- E2E tests and the smoke script write to the development database and leave test users behind.
- Not yet verified: CI run on GitHub, Postman collection run, dashboard/report numbers compared against the
  database, screenshots, and a clean-room reinstall.

## Manual/integration flow

React -> NestJS -> PostgreSQL and NestJS -> FastAPI -> NestJS -> PostgreSQL are exercised by starting
all three services and following `docs/user-guide.md` with `sample-data/sample-network-events.csv`:
register/login -> upload -> analyse -> predictions -> create incident -> assign -> comment ->
status change -> audit logs -> reports/summary. The Postman collection mirrors every step by hand.