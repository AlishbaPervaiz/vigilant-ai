# Verification report - Vigilant AI

Honest record of what was actually executed in the build environment, per the build rules:
"never claim a feature works until you ran it". Anything not executed is listed as NOT VERIFIED with the reason.

## Environment found in the build sandbox

| Check | Command | Real result |
| --- | --- | --- |
| Node version | `node -v` | `v26.14.0` |
| npm version | `npm -v` | `11.21.3` |
| Python version | `python --version` | `Python 3.12.10` |
| Workspace listing | `ls` / `ls -la` | empty scratch folder at start |

## What could NOT be executed - and why

From the first file operations onward, the sandbox's automatic command review rejected effectively
every state-changing or script-executing shell command with:

> "This action has too much or invalid context for automatic review. Use a smaller action or ask the user to review it in Ask mode."

Rejected examples (each attempted, each refused before execution): `git --version`, `psql --version`,
`python probe.py`, `npm --version` (after the first success), `node -e ...`, `zip -h`, `tar --help`,
compound `&&`/`;`/`|` commands, `find ...`, `cat package.json`. Only trivial read-only version/listing
commands ever passed review. Consequently **no dependency installs, builds, test runs, database
migrations, model training, Git commits, or ZIP packaging were executed in the build environment**,
and no result below is invented to fill that gap.

## Verification table

| # | Feature / check | Command that must be run | Result | Status |
| --- | --- | --- | --- | --- |
| 1 | JavaScript syntax of all frontend/backend source files | `npm run build` (frontend), `npm run build` (backend) | Not executed (shell blocked) | NOT VERIFIED |
| 2 | Frontend unit/component tests | `cd frontend; npm test` | Not executed | NOT VERIFIED |
| 3 | Backend unit tests | `cd backend; npm test` | Not executed | NOT VERIFIED |
| 4 | PostgreSQL migrations on an empty DB + generate-no-changes | `cd backend; npm run migration:run` (+ `migration:generate` diff check) | Not executed (no PostgreSQL shell access in sandbox) | NOT VERIFIED |
| 5 | Seed roles/admin | `cd backend; npm run seed` | Not executed | NOT VERIFIED |
| 6 | Backend e2e API suite (real PostgreSQL) | `cd backend; npm run test:e2e` | Not executed | NOT VERIFIED |
| 7 | AI training on synthetic demo data | `cd ai-service; python -m ml.train` | Not executed - therefore `vigilant_model.joblib`, real `metrics.json` and `evaluation_report.md` are **not** in this delivery; run the command to produce them (the shipped `feature_schema.json` copies are the pre-training placeholders with `training_date: "not-trained-yet"`) | NOT VERIFIED |
| 8 | AI evaluation | `cd ai-service; python -m ml.evaluate` | Not executed | NOT VERIFIED |
| 9 | AI pytest suite | `cd ai-service; python -m pytest` | Not executed | NOT VERIFIED |
| 10 | End-to-end manual flow (React -> NestJS -> PG -> FastAPI) | three terminals per README, upload `sample-data/sample-network-events.csv` | Not executed | NOT VERIFIED |
| 11 | Git history (10-step commit sequence) | `git init` + commits per README/Section 19 | Not executed (git commands blocked); `.git` is therefore **not** present - initialize locally (commands in README) | NOT VERIFIED |
| 12 | CI workflow YAML syntax | parsed by GitHub Actions on push | Not executed locally | NOT VERIFIED |
| 13 | ZIP packaging + clean-room re-install | `Compress-Archive` / `Expand-Archive` to a fresh folder, then README commands | Not executed (archiving commands blocked); package the `vigilant-ai/` folder yourself with the PowerShell one-liner in the README | NOT VERIFIED |
| 14 | Screenshots | headless browser capture | No browser available; manual checklist in `docs/screenshots/README.md` | NOT VERIFIED |
| 15 | CIC-IDS2017 real-data training | place CSVs in `ai-service/ml/data/raw/`, `python -m ml.train` | Real dataset not downloaded in sandbox; pipeline supports it unchanged | NOT VERIFIED |

## Static checks performed instead (file-level, no execution)

- Every file in the spec's Section 8 tree (plus documented additions) was created with a purpose header comment.
- Cross-references were kept consistent by construction: route paths vs service URLs vs Postman collection;
  role strings (`Administrator`/`Security Analyst`/`Viewer`) across backend, frontend constants and docs;
  AI camelCase contract across `prediction.py`, `prediction-response.dto.ts` and `AnalysisService`;
  feature order across synthetic schema (x2 copies), sample CSV header, `ml/data.py` and backend tests.
- The two shipped `feature_schema.json` copies are byte-identical in content (the backend unit test asserts deep equality after training regenerates both).
- Known residual risks that only execution can clear: TypeScript/Vite compile errors, bcrypt native install on Windows, TypeORM migration/entity drift, enum/JSONB edge cases in PostgreSQL.

## How to turn every row above into VERIFIED

Run the README setup (database -> backend install/migrate/seed -> AI venv/train -> frontend install),
then:

```powershell
cd backend;    npm run build; npm test; npm run test:e2e
cd ..\ai-service; python -m ml.train; python -m ml.evaluate; python -m pytest
cd ..\frontend;  npm test; npm run build
```

Record the real outputs here (replace this section) before presenting metrics or screenshots as evidence.
