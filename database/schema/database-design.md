# Database design - Vigilant AI (PostgreSQL + TypeORM)

The authoritative ERD is in `docs/database-erd.md`. This file is the SQL-level companion:
every table below exists in the migration
`backend/src/database/migrations/1704067200000-InitialSchema.ts` and matches the TypeORM entities.

## Tables

| Table | Primary key | Important columns | Notes |
| --- | --- | --- | --- |
| `roles` | `id` integer identity (the only non-UUID PK) | `name` UNIQUE, `description`, `created_at` | Seeded: Administrator, Security Analyst, Viewer |
| `users` | `id` uuid (`gen_random_uuid()`, pgcrypto) | `email` UNIQUE (stored lowercase), `full_name`, `password_hash` (bcrypt, never returned), `role_id` FK RESTRICT, `is_active`, timestamps, `last_login_at` | 1 user -> 1 role |
| `upload_batches` | uuid | `file_name`, `uploaded_by` FK, `total_rows`, `valid_rows`, `rejected_rows`, `rejection_summary` jsonb, `analysis_status` (`pending|running|completed|failed`, CHECK), `analysis_error`, upload/start/complete timestamps | One row per CSV upload; created before parsing so no upload is lost when AI is down |
| `network_events` | uuid | `batch_id` FK CASCADE, `row_number`, nullable core columns (`source_ip`, `destination_ip`, `source_port`, `destination_port`, `protocol`, `event_timestamp`, `original_label`), `features` jsonb, `created_at` | UNIQUE(batch_id,row_number); indexes on batch, timestamp, destination port |
| `predictions` | uuid | `event_id` FK CASCADE, `predicted_label`, `confidence` numeric(5,4) nullable CHECK 0..1, `model_name`, `model_version`, `created_at` | 1 event -> many predictions over time; indexes on event, label, created |
| `incidents` | uuid | `title`, `description`, `severity` CHECK (`low|medium|high|critical`), `status` CHECK (`open|investigating|resolved|closed|reopened`), nullable `event_id`/`prediction_id` FK SET NULL, `created_by` FK RESTRICT, `resolved_at` | Current assignee is derived from the newest assignment row; indexes on status, severity, created |
| `incident_assignments` | uuid | `incident_id` FK CASCADE, `assignee_id`, `assigned_by`, `note`, `assigned_at` | Full assignment history |
| `incident_comments` | uuid | `incident_id` FK CASCADE, `author_id`, `body`, `created_at` | Investigation notes |
| `notifications` | uuid | `user_id` FK CASCADE, nullable `incident_id` FK SET NULL, `type`, `message`, `is_read`, `created_at` | In-app notifications |
| `audit_logs` | uuid | nullable `actor_id` FK SET NULL, `action`, `entity_type`, `entity_id`, `metadata` jsonb (sanitized), `ip_address`, `created_at` | Indexes on actor, action, created |

## Relationships

- Role 1 -> N User; User N -> 1 Role.
- UploadBatch 1 -> N NetworkEvent (CASCADE); NetworkEvent 1 -> N Prediction (CASCADE).
- Incident N -> 0..1 NetworkEvent (SET NULL) and N -> 0..1 Prediction (SET NULL).
- Incident 1 -> N IncidentAssignment / IncidentComment (CASCADE).
- User 1 -> N IncidentComment, IncidentAssignment (as assignee/assigner), Notification (CASCADE), AuditLog (SET NULL).

## Normalization

- **1NF:** every column is atomic; variable-length feature vectors are stored as structured JSONB
  (`features`) with a versioned schema file rather than repeated columns - appropriate because the
  model schema, not the relational model, owns that shape.
- **2NF:** all non-key attributes depend on the whole primary key (single-column UUID keys; no partial dependencies).
- **3NF:** no transitive dependencies - role names live only in `roles`, assignee identity only in
  `users`, prediction metadata only in `predictions`; the incident's current assignee is derived
  from assignment history instead of being duplicated on `incidents`.
