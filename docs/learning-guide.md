# Learning guide - Vigilant AI (folder by folder, file by file)

Simple English map of the project. Read top to bottom the first time; afterwards use it as a dictionary.

## Root

- `README.md` - start here: setup, run commands, default accounts.
- `.gitignore` - tells Git what to ignore (secrets in `.env`, `node_modules`, `.venv`, datasets...).
- `.vscode/` - shared editor settings/extensions so everyone learns with the same setup.
- `.github/workflows/ci.yml` - GitHub Actions: installs + builds + tests every service (backend gets a real PostgreSQL container).
- `sample-data/sample-network-events.csv` - a tiny labeled CSV you can upload immediately to try the whole flow.
- `postman/` - ready-made API requests (collection + local environment) for exploring the backend by hand.

## frontend/ (React - what the user sees)

- `index.html` - the single HTML page; loads `src/main.jsx`. `public/` holds the logo/favicon SVGs.
- `vite.config.js` - dev server on port 5173; also configures Vitest (the test runner).
- `src/main.jsx` - app entry: Router + styles + `<App/>`.
- `src/App.jsx` - wraps everything in the auth provider, then shows the routes.
- `src/context/AuthContext.jsx` - "who is logged in?" for the whole app. On load it asks the backend
  `GET /users/me` to prove a stored token is still valid; logout clears it.
- `src/hooks/useAuth.js` - shortcut to read that context. `src/hooks/useFetch.js` - shortcut for
  "load data, show loading/error, refetch" used by every page.
- `src/services/api.js` - the one Axios object: base URL from `.env`, adds the JWT to every request,
  logs you out everywhere on a 401. The other service files (`authService`, `eventService`,
  `incidentService`, `analysisService`, `reportService`) are thin named wrappers over it - one file per topic.
- `src/routes/` - `AppRoutes.jsx` is the address book; `ProtectedRoute.jsx` (logged in?) and
  `RoleRoute.jsx` (right role?) are the door guards.
- `src/components/common/` - reusable building blocks: `Button`, `Loader`, `Modal`, `StatusBadge`
  (colored labels), `ConfirmDialog`, `Toast` (pop-up messages).
- `src/components/layout/` - the app frame: `Sidebar` (role-aware menu), `Topbar` (title, notification
  bell with real data, user menu/logout), `MainLayout` (frame + footer), `ProtectedLayout` (redirects guests).
- `src/components/dashboard/` - `StatCard`, `ThreatChart`, `IncidentChart`, `RecentActivity` (all fed by `/reports/summary`).
- `src/components/events/` - `CSVUpload` (file picker + progress + accepted/rejected summary),
  `EventFilters`, `EventTable`.
- `src/components/incidents/` - `IncidentTable`, `IncidentForm` (create/edit), `IncidentDetails`
  (read-only view + history), `CommentSection`.
- `src/pages/` - one file per screen: `auth/Login`, `auth/Register`, `Dashboard`, `NetworkEvents`,
  `ThreatAnalysis`, `Incidents`, `IncidentDetailsPage`, `UserManagement`, `AuditLogs`, `Reports`, `NotFound`.
  Pages fetch data and compose components; they contain almost no shared UI code themselves.
- `src/utils/` - `constants.js` (roles/statuses/labels shared with the backend), `formatDate.js`, `toast.js`.
- `src/styles/` - `global.css` (palette, modal, toasts), `layout.css` (sidebar/topbar/responsive),
  `dashboard.css` (stat cards), `auth.css` (login pages).
- `src/tests/` - Vitest + Testing Library tests (login/register forms, route guards, sidebar roles,
  CSV validation, incident form).

Data flow: page -> hook -> service -> `api.js` -> NestJS. The frontend never calls PostgreSQL or Python.

## backend/ (NestJS + TypeORM - the brain)

Every feature folder follows the same pattern: **controller** (HTTP in/out, thin) -> **service**
(business rules) -> **repository/entity** (database). DTOs validate input before anything runs.

- `src/main.ts` - boots the app: checks required env vars, sets prefix `/api/v1`, validation pipe,
  CORS (frontend origin only), helmet, and the standard error filter.
- `src/app.module.ts` - root module wiring config, database, throttler and all feature modules.
- `src/app.controller.ts` - `GET /health` liveness check.
- `src/common/` - `constants.ts` (role names, secret-key scrubbing), `filters/http-exception.filter.ts`
  (every error becomes the standard `{statusCode,error,message,path,timestamp}` shape),
  `interceptors/audit.interceptor.ts` (logs successful mutating requests), `decorators/current-user.decorator.ts`
  (`@CurrentUser()`), `dto/pagination-query.dto.ts` (shared page/limit).
- `src/database/data-source.ts` - one DB config used by both the app and the migration CLI
  (`synchronize: false` - migrations own the schema). `seed.ts` creates the 3 roles + the dev admin
  from env vars (refuses to run in production). `migrations/` creates all 10 tables.
- `src/roles/` - `Role` entity, `@Roles()` decorator, `RolesGuard` (the bouncer comparing your role).
- `src/auth/` - register (always Viewer - the DTO has no role field), login (bcrypt check, generic
  errors), JWT issuing; `strategies/jwt.strategy.ts` re-loads your user+role from PostgreSQL per request.
- `src/users/` - profile (`/users/me`), admin list, role changes, activate/deactivate
  (self/last-admin protections), assignable-analysts list. `presentUser()` guarantees the password hash never leaves.
- `src/network-events/` - the CSV pipeline: multer upload -> header/row validation against
  `schema/dataset-schema.json` -> `upload_batches` row -> bulk insert of `features` JSONB -> paginated,
  filterable listing + batch history.
- `src/analysis/` - calls FastAPI in chunks (with careful retries), validates every prediction,
  saves per chunk in a transaction, updates batch status; also serves `GET /predictions`.
- `src/incidents/` - incident CRUD + status workflow (`open->investigating->resolved->closed`, reopened),
  assignment history (current assignee = newest row), comments, notifications - multi-write actions in transactions.
- `src/notifications/` - per-user inbox: list mine, mark read/read-all.
- `src/audit/` - `AuditService.record()` writes sanitized audit rows; `GET /audit-logs` is Admin-only.
- `src/reports/` - `/reports/summary`: every dashboard number is a live SQL count/group-by here.
- `test/app.e2e-spec.ts` - end-to-end API tests against a real PostgreSQL test database.

## ai-service/ (FastAPI + scikit-learn - the model)

- `app/main.py` - app entry (`python -m app.main`); loads the model once at startup.
  A missing model does **not** crash it: `/health` reports `model_missing` and `/predict` returns 503.
- `app/core/config.py` - env vars (`AI_SERVICE_HOST/PORT`, `MODEL_PATH`).
- `app/api/routes.py` - `GET /health`, `POST /predict`, `GET /schema` (ADDED).
- `app/schemas/` - Pydantic request/response models (camelCase to match NestJS exactly).
- `app/services/prediction_service.py` - loads the one joblib artifact, validates features, predicts
  labels + confidence.
- `app/utils/preprocessing.py` - cleaning shared by training **and** inference so they can never drift
  (infinity -> missing, numeric coercion, fixed column order).
- `ml/data.py` - dataset loading: real CSVs from `ml/data/raw/` (headers normalized, identifiers excluded,
  label found by name) or the labeled synthetic demo fallback; stratified split helper.
- `ml/train.py` - `python -m ml.train`: imputer (fit on train only) + Random Forest (`class_weight=balanced`),
  saves one artifact + `feature_schema.json` to **both** schema locations, writes metrics.
- `ml/evaluate.py` - `python -m ml.evaluate`: accuracy/precision/recall/F1 (macro + weighted), per-class
  table, confusion matrix, benign false-positive rate -> `metrics.json` + `evaluation_report.md`.
- `ml/predict.py` - CLI: predict a CSV from the terminal. `ml/notebooks/model_experiment.ipynb` -
  the inspection notebook (columns, class balance, missing/infinite/duplicates) mirroring the training code.
- `ml/models/` - generated: `vigilant_model.joblib`, `feature_schema.json`, `metrics.json`, `evaluation_report.md`.
- `tests/` - pytest: health, prediction (missing model, valid, batch, invalid), preprocessing consistency
  (training path == service path), metrics-file generation.

## database/ and docs/

- `database/` - documentation side of the database: design notes, ERD companion, SQL seed reference.
  (Executable schema lives in `backend/` on purpose - see `database/README.md`.)
- `docs/` - `architecture.md` (big picture + security), `api-documentation.md` (every endpoint),
  `database-erd.md` (Mermaid ERD), `user-guide.md` (per-role instructions), `testing-report.md`,
  `verification-report.md` (what was actually run), `assumptions.md`, `dependencies.md` (why each library),
  `implementation-checklist.md` (phase-by-phase status), `screenshots/` (manual screenshot checklist).

## How a click travels (example: "Run analysis")

ThreatAnalysis page -> `analysisService.triggerAnalysis` -> NestJS `AnalysisController` ->
`AnalysisService` loads stored features -> HTTP chunk -> FastAPI `POST /predict` ->
validated predictions saved to PostgreSQL -> batch marked `completed` -> page refetches and shows them.
