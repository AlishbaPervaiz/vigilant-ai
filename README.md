<!-- Purpose: Project overview, setup and run instructions. Start here. -->
# Vigilant AI - Intelligent Cybersecurity Monitoring and Incident Management System

A full-stack academic project: React frontend, NestJS backend, PostgreSQL database, and a Python
FastAPI AI service that classifies uploaded network-traffic CSVs with a Random Forest model.
Analysts review predictions, create incidents, assign them, comment, and track everything in audit logs.

> **Scope limits:** Vigilant AI performs **batch CSV analysis with human review**. It does **not** provide
> live network monitoring and does **not** automatically block IP addresses or devices.
> Model "confidence" is the model's own score, never a guaranteed probability of malicious activity.

## Architecture at a glance

```
React (5173) -> NestJS REST API (3000, /api/v1) -> PostgreSQL (5432)
AI analysis:  React -> NestJS -> Python FastAPI (8000) -> NestJS -> PostgreSQL -> React
```

See `docs/architecture.md`, `docs/api-documentation.md`, `docs/database-erd.md` and the
beginner-friendly map in `docs/learning-guide.md`.

## Prerequisites

- Node.js 20+
- Python 3.10-3.12
- PostgreSQL 14+
- Git

Windows PowerShell may block scripts once; allow them for your user:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

## Quick start (Windows PowerShell)

```powershell
# 1. If you received a folder instead of vigilant-ai.zip, zip it first (optional):
# Compress-Archive -Path .\vigilant-ai -DestinationPath .\vigilant-ai.zip
# Then unzip anywhere, e.g.:
Expand-Archive .\vigilant-ai.zip -DestinationPath D:\
cd D:\vigilant-ai

# 2. Database (one time) - enter the postgres password when asked
psql -U postgres -h localhost
#   CREATE USER vigilant_user WITH PASSWORD 'ChooseAStrongPassword123';
#   CREATE DATABASE vigilant_ai OWNER vigilant_user;
#   \c vigilant_ai
#   CREATE EXTENSION IF NOT EXISTS pgcrypto;
#   \q

# 3. Backend (one time)
cd D:\vigilant-ai\backend
npm install
copy env.example .env        # then edit .env: DB password, JWT_SECRET (long random), SEED_ADMIN_*
npm run migration:run
npm run seed

# 4. AI service (one time)
cd D:\vigilant-ai\ai-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy env.example .env
python -m ml.train            # real CIC-IDS2017 CSVs in ml\data\raw if present, else the labeled synthetic demo model
python -m ml.evaluate

# 5. Frontend (one time)
cd D:\vigilant-ai\frontend
npm install
copy env.example .env
```

> Note: each service ships its example env file as `env.example` (rename it to `.env.example` after copying
> to `.env` if your tooling expects the dotfile name). The variables inside are exactly as documented in Section 18 of the spec.

Start the three services (three separate terminals):

```powershell
# Terminal 1 - AI service
cd D:\vigilant-ai\ai-service; .\.venv\Scripts\Activate.ps1; python -m app.main
# Terminal 2 - Backend
cd D:\vigilant-ai\backend; npm run start:dev
# Terminal 3 - Frontend
cd D:\vigilant-ai\frontend; npm run dev
```

Open http://localhost:5173. Health checks: http://localhost:3000/api/v1/health and http://127.0.0.1:8000/health.

Tests:

```powershell
cd backend;    npm test; npm run test:e2e
cd ..\ai-service; python -m pytest
cd ..\frontend;  npm test; npm run build
```

## Default accounts and roles

- Public registration always creates a **Viewer**. There is no public way to become an Administrator.
- The development **seed administrator** is created by `npm run seed` from `backend/.env`
  (`SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_FULL_NAME`). There is **no default password in code** -
  set a strong one in `.env` before seeding, then log in with it at http://localhost:5173.
- Seeded roles: `Administrator`, `Security Analyst`, `Viewer`. An Administrator promotes accounts
  (User Management page) and cannot demote/deactivate themselves or the last active Administrator.

Full permission matrix: see `docs/user-guide.md`.

## Dataset: real CIC-IDS2017 or synthetic demo?

- **Real data (recommended):** download the CIC-IDS2017 MachineLearningCVE CSV files, place them in
  `ai-service/ml/data/raw/`, then run `python -m ml.train` and `python -m ml.evaluate` from `ai-service/`.
  The pipeline inspects the headers (whitespace-normalized), labels, feature types and class balance itself -
  see `ai-service/ml/data.py` and `ai-service/ml/notebooks/model_experiment.ipynb`.
- **Synthetic demo (default fallback):** if no usable CSV is present, training generates a small, clearly
  labeled synthetic dataset and a demo model whose `model_version` contains `-synthetic-demo`
  (`random-forest-synthetic-demo-v1`). Its metrics are labeled SYNTHETIC everywhere and must never be
  presented as CIC-IDS2017 results. To switch to real data later, add the CSVs and re-run training;
  both schema copies and the artifacts regenerate consistently.

A tiny labelled sample for trying the UI immediately: `sample-data/sample-network-events.csv`.

## Git

Initialize the repository and commit per phase (the build environment for this delivery could not execute
Git, so no `.git` history is bundled - see `docs/verification-report.md`):

```powershell
cd D:\vigilant-ai
git init
git add .; git commit -m "Initial project structure"
# then commit per phase as you work: frontend foundation, backend foundation, database,
# authentication, events, AI integration, incidents, dashboard/reports, testing/docs
```

## Packaging as a ZIP

```powershell
# From the folder ABOVE vigilant-ai/ (excludes nothing important; .env/node_modules/.venv are gitignored
# but remove them explicitly if present so secrets never ship):
Compress-Archive -Path .\vigilant-ai -DestinationPath .\vigilant-ai.zip
```

## Environment variables

| Service | Variables |
| --- | --- |
| Frontend | `VITE_API_BASE_URL` |
| Backend | `PORT`, `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER`, `DATABASE_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `AI_SERVICE_URL`, `MAX_UPLOAD_SIZE`, plus documented `FRONTEND_URL`, `NODE_ENV`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_FULL_NAME`, `AI_REQUEST_TIMEOUT_MS`, `AI_BATCH_SIZE` |
| AI service | `AI_SERVICE_HOST`, `AI_SERVICE_PORT`, `MODEL_PATH` |

Never commit a real `.env`. Every service fails fast / reports clearly when required values are missing.

## Troubleshooting (Windows)

- **PowerShell execution policy**: run the `Set-ExecutionPolicy` command above once.
- **`psql` not recognized**: add your PostgreSQL `bin` folder (e.g. `C:\Program Files\PostgreSQL\16\bin`)
  to the PATH environment variable, or use the full path to `psql.exe`. The pgAdmin GUI can run the
  same CREATE USER/DATABASE/EXTENSION statements if you prefer.
- **Backend fails on missing env vars**: copy `env.example` to `.env` in `backend/` and fill every value
  (the backend refuses to start without a >=32-character `JWT_SECRET`).
- **Analysis says the AI service is unavailable**: start the AI service and run `python -m ml.train` first;
  uploaded events are stored safely and can be analysed later (`/health` on port 8000 shows `model_missing`
  until a model exists).
- **Port already in use**: stop the other process using 5173/3000/8000, or change `PORT` (backend) /
  `AI_SERVICE_PORT` (AI) and the matching URLs in the other `.env` files. The frontend port 5173 is fixed (`strictPort`).
- **Login does nothing / 401 loop**: open http://localhost:5173 after all three services run; check the
  browser console and `GET /users/me` works with your token (backend terminal shows the request).

## Documentation map

- `docs/architecture.md` - system design, data flow, security, severity-mapping rule
- `docs/api-documentation.md` - every endpoint (incl. ADDED ones), bodies, errors
- `docs/database-erd.md` + `database/schema/database-design.md` - schema, keys, normalization
- `docs/user-guide.md` - per-role usage
- `docs/learning-guide.md` - file-by-file tour for learners
- `docs/testing-report.md` - what the tests cover; `docs/verification-report.md` - what was actually run
- `docs/assumptions.md`, `docs/dependencies.md`, `docs/implementation-checklist.md`
