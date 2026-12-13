# Assumptions and additions - Vigilant AI

Decisions taken where the spec was silent, plus every deliberate addition beyond the required file/endpoint list.

## Assumptions

1. **Dataset**: CIC-IDS2017 CSVs could not be downloaded in the build environment, so following the spec's
   fallback rule the project ships a complete real-data pipeline (drop any MachineLearningCVE CSV into
   `ai-service/ml/data/raw/` and re-run `python -m ml.train`) **plus** a clearly labeled synthetic demo
   dataset/model (`model_version` contains `-synthetic-demo`). Synthetic metrics are labeled everywhere and
   must not be presented as CIC-IDS2017 results.
2. **Environment file names**: the build tooling refused to create files literally named `.env.example`,
   so each service ships `env.example` instead. Copy it to `.env` (`copy env.example .env` on Windows).
   The variable names inside are exactly as specified.
3. **Feature schema**: 19 numeric CIC-style flow features (see `dataset-schema.json`). Feature values must be
   finite with absolute value <= 1e12; labels must be one of the schema classes. Ports must be 0-65535.
4. **Header-invalid uploads** still create an `upload_batches` row recording the missing columns, then return 400.
5. **Assigning an incident does not change its status** (it stays `open` until an analyst moves it).
6. **Suggested severity mapping** (DoS=critical, Botnet/Infiltration=high, PortScan=medium, BENIGN=low) is a
   documented application rule in `docs/architecture.md`, applied only as a UI default.
7. **Reports printing** uses the browser print dialog ("Print / save as PDF") instead of a server PDF library.
8. **Incident status `reopened`** clears `resolved_at`; resolving sets it.

## Additions beyond the spec (all documented where they occur)

- Backend: `GET /health` (public liveness), `GET /users/assignable` (required by the UI matrix),
  `POST /users`, `PATCH /users/:id`, `PATCH /users/:id/status` (needed by the User Management UI),
  `GET /network-events/batches` + `GET /network-events/batches/:id`,
  `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`,
  `common/constants.ts`, `common/dto/pagination-query.dto.ts`, per-module filter DTOs,
  `@nestjs/throttler` + `helmet` (security), `dotenv` loading in `data-source.ts`.
- AI service: `GET /schema`, `ml/data.py` (shared dataset loading for train/evaluate/predict),
  `ml/models/feature_schema.json` + `metrics.json`/`evaluation_report.md` are generated artifacts.
- Frontend: `utils/toast.js` + `components/common/Toast.jsx` (toast notifications),
  `services/reportService.js` also carries notifications/audit-log calls to keep the spec's service list.
- Postman environment file (`postman/vigilant-ai.postman_environment.json`) in addition to the collection.
- `backend/tsconfig.build.json` (standard NestJS build config), test files (`*.spec.ts`, `src/tests/*.test.jsx`,
  `test/app.e2e-spec.ts`), per-service `env.example` files (see assumption 2).
- CI backend job sets `SEED_ADMIN_*` env vars so `npm run seed` can run in CI exactly as documented.
