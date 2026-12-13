# Verification report - Vigilant AI

Record of what was actually executed on the developer machine (Windows, PowerShell), 12-13 Dec 2026.
Anything not executed is listed as NOT VERIFIED with the reason.

## Environment

| Item | Value |
| --- | --- |
| OS / shell | Windows, PowerShell 5.1 |
| Node / npm | v26.14.0 (non-LTS "Current"), npm 11.x |
| Python | 3.12.10 |
| PostgreSQL | 18.7 (Windows service `postgresql-x64-18`) |
| Git | 2.56.1.windows.2 |

## Verification table

| # | Check | Command | Result | Status |
| --- | --- | --- | --- | --- |
| 1 | Backend compile | `cd backend; npm run build` | 0 errors (after tsconfig/rxjs/type fixes) | VERIFIED |
| 2 | Frontend build | `cd frontend; npm run build` | Passed (chunk-size warning only) | VERIFIED |
| 3 | Migrations on empty DB | `npm run migration:run` | 11 tables created | VERIFIED |
| 4 | Seed roles and admin | `npm run seed` | Roles and admin created | VERIFIED |
| 5 | AI training (synthetic demo data) | `python -m ml.train` | Model, schema files written | VERIFIED |
| 6 | AI evaluation | `python -m ml.evaluate` | metrics.json, evaluation_report.md written | VERIFIED |
| 7 | AI tests | `python -m pytest` | 10 passed | VERIFIED |
| 8 | Backend unit tests | `npm test` | 4 suites, 17 tests passed | VERIFIED |
| 9 | Backend e2e (real PostgreSQL) | `npm run test:e2e` | 12 tests passed | VERIFIED |
| 10 | Frontend tests | `npm test` | 3 files, 10 tests passed | VERIFIED |
| 11 | API smoke test | `scripts/api-smoke-test.ps1` | 44 passed, 0 failed | VERIFIED |
| 12 | Manual flow in browser | login, CSV upload (27/27 valid), analysis, incident create | Worked | VERIFIED (manual) |
| 13 | Create incident from event details | Network Events > View details | Worked | VERIFIED (manual) |
| 14 | Git history | `git commit` | Initial commit fece57c plus follow-up commits | VERIFIED |
| 15 | CI workflow | GitHub Actions on push | Not run | NOT VERIFIED |
| 16 | Postman collection run | Import and run in Postman | Import failed while internet was down | NOT VERIFIED |
| 17 | Dashboard and Reports page numbers in UI | Compare UI to DB | Not systematically checked | NOT VERIFIED |
| 18 | Screenshots | Manual capture | Not done | NOT VERIFIED |
| 19 | Real CIC-IDS2017 training | Place CSVs in ai-service/ml/data/raw, `python -m ml.train` | Dataset not used | NOT VERIFIED |
| 20 | Clean-room reinstall from ZIP | Fresh folder, README steps | Not done | NOT VERIFIED |

## Important limits

- The model is a **synthetic demo** (`random-forest-synthetic-demo-v1`). Its metrics (accuracy 1.0) are NOT
  CIC-IDS2017 results and must not be presented as such.
- Backend e2e tests and the smoke script run against the development database and leave test users behind.

## Defects found and fixed during verification

- 114 TypeScript errors on first build (strictPropertyInitialization, missing rxjs, ObjectLiteral, optional audit paging).
- AuditModule needed to be global (Nest dependency resolution error).
- TypeORM orderBy must use entity property names (batch list returned 500).
- Role change did not persist (relation object overrode roleId); fixed in `UsersService.changeRole`.
- Incident severity values are lowercase (`low|medium|high|critical`); the smoke script was corrected.
- Frontend tests failed on Node v26 (`window.localStorage` undefined); setup.js now provides an in-memory fallback.
- `backend/env.example` contained a real password; replaced with placeholders before the first commit.