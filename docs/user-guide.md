# User guide - Vigilant AI

Vigilant AI is a **batch CSV analysis** tool with human review. It does not monitor live traffic and
never blocks IPs/devices automatically. Everything you see comes from the database.

## Roles at a glance

| What you can do | Administrator | Security Analyst | Viewer |
| --- | --- | --- | --- |
| View dashboard, events, predictions, incidents, reports | yes | yes | yes |
| Upload CSV, run analysis | yes | yes | no |
| Create/update incidents, assign, comment | yes | yes | no |
| View audit logs | yes | no | no |
| Manage users (roles, activate/deactivate) | yes | no | no |

Public registration always creates a **Viewer**. An Administrator promotes accounts (User Management).

## Getting started

1. Open http://localhost:5173 and log in. The development administrator is the seed account from
   `backend/.env` (`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`).
2. New to the system? Register a Viewer account, then ask an Administrator to promote you to
   Security Analyst if you need upload/incident rights.

## Dashboard

Four live counters (total events, threat detections, open incidents, resolved incidents), charts for
threat categories and incident statuses, and recent activity (latest audit actions + events).

## Network Events

- **Upload a CSV** (Analyst/Admin): choose a `.csv` file and upload. The summary tells you how many rows
  were accepted/rejected and why (first reasons listed). Only columns in the trained schema are accepted -
  try `sample-data/sample-network-events.csv`.
- **Upload batches** table shows every upload with its analysis status. **Analyse** sends the batch to the
  AI service; if the AI service is down the batch is marked *failed* and nothing is lost - run it again later.
- **Stored events** table: filter by search text, predicted label, protocol, destination port and dates.
  **View** shows the full stored feature vector.

## Threat Analysis

- Read the human-review notice: model confidence is the model's own score, not proof of maliciousness.
- **Run analysis** per batch, then review **prediction history** (filter by label/search).
- **Create incident** from a suspicious prediction: title/severity are pre-filled with a suggested
  severity (an application rule you can change), linked to the event + prediction automatically.

## Incidents

- Create incidents manually or from predictions; open one to see linked event/prediction, assignment
  history and comments.
- **Update**: change severity/status. Workflow: `open -> investigating -> resolved -> closed`
  (`reopened` is allowed from resolved/closed). Invalid jumps are rejected with a clear message.
- **Assign**: pick an active Analyst/Administrator; they get a notification (bell in the top bar).
- **Comment**: add investigation notes; the current assignee is notified.

## Reports

Live totals and breakdowns (threat categories, incidents by status/severity, original upload labels,
recent batches) with an optional date range. **Print / save as PDF** uses your browser print dialog.

## Administrator pages

- **User Management**: search users, change roles, activate/deactivate. You cannot demote/deactivate
  yourself, and the system always keeps at least one active Administrator.
- **Audit Logs**: who did what and when (logins, uploads, analysis, incident changes...). Passwords and
  tokens are never recorded.

## Troubleshooting

- "Cannot reach the backend" -> start the backend (`npm run start:dev` in `backend/`).
- Analysis fails with AI unavailable -> start the AI service and train/restart it (`python -m ml.train`
  in `ai-service/`), then re-run analysis; uploaded events are safe.
- Upload rejected for missing columns -> your CSV must contain the schema's feature columns plus `Label`
  (see `backend/src/network-events/schema/dataset-schema.json`).
