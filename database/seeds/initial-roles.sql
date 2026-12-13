-- Purpose: SQL reference mirror of the role seed (backend/src/database/seed.ts is the executable version).
-- Run manually only if you prefer SQL seeding: psql -U vigilant_user -d vigilant_ai -f database/seeds/initial-roles.sql
INSERT INTO roles (name, description) VALUES
  ('Administrator', 'Full access including user management and audit logs.'),
  ('Security Analyst', 'Can upload CSVs, run analysis and manage incidents.'),
  ('Viewer', 'Read-only access to dashboards, events, predictions and reports.')
ON CONFLICT (name) DO NOTHING;
