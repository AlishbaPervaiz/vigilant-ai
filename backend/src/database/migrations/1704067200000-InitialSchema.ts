// Purpose: Initial database migration. Creates the pgcrypto extension and all 10 tables
// (roles, users, upload_batches, network_events, predictions, incidents,
// incident_assignments, incident_comments, notifications, audit_logs) with FKs, unique
// constraints, CHECK constraints for enum-like columns and indexes.
// Connects to: data-source.ts (runs it), entities/* (must match this schema exactly).
import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1704067200000 implements MigrationInterface {
  name = 'InitialSchema1704067200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE "roles" (
        "id" SERIAL NOT NULL,
        "name" character varying(100) NOT NULL,
        "description" text,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_roles_name" UNIQUE ("name"),
        CONSTRAINT "PK_roles" PRIMARY KEY ("id")
      )`);

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" character varying(255) NOT NULL,
        "full_name" character varying(150) NOT NULL,
        "password_hash" character varying NOT NULL,
        "role_id" integer NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "last_login_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "FK_users_role" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT
      )`);

    await queryRunner.query(`
      CREATE TABLE "upload_batches" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "file_name" character varying(255) NOT NULL,
        "uploaded_by" uuid NOT NULL,
        "total_rows" integer NOT NULL DEFAULT 0,
        "valid_rows" integer NOT NULL DEFAULT 0,
        "rejected_rows" integer NOT NULL DEFAULT 0,
        "rejection_summary" jsonb,
        "analysis_status" character varying(20) NOT NULL DEFAULT 'pending',
        "analysis_error" text,
        "uploaded_at" TIMESTAMP NOT NULL DEFAULT now(),
        "analysis_started_at" TIMESTAMP WITH TIME ZONE,
        "analysis_completed_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_upload_batches" PRIMARY KEY ("id"),
        CONSTRAINT "CK_upload_batches_status" CHECK ("analysis_status" IN ('pending','running','completed','failed')),
        CONSTRAINT "FK_upload_batches_user" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT
      )`);

    await queryRunner.query(`
      CREATE TABLE "network_events" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "batch_id" uuid NOT NULL,
        "row_number" integer NOT NULL,
        "source_ip" character varying(45),
        "destination_ip" character varying(45),
        "source_port" integer,
        "destination_port" integer,
        "protocol" character varying(20),
        "event_timestamp" TIMESTAMP WITH TIME ZONE,
        "original_label" character varying(100),
        "features" jsonb NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_network_events_batch_row" UNIQUE ("batch_id", "row_number"),
        CONSTRAINT "PK_network_events" PRIMARY KEY ("id"),
        CONSTRAINT "FK_network_events_batch" FOREIGN KEY ("batch_id") REFERENCES "upload_batches"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_network_events_batch" ON "network_events" ("batch_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_network_events_timestamp" ON "network_events" ("event_timestamp")`);
    await queryRunner.query(`CREATE INDEX "IDX_network_events_dest_port" ON "network_events" ("destination_port")`);

    await queryRunner.query(`
      CREATE TABLE "predictions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "event_id" uuid NOT NULL,
        "predicted_label" character varying(100) NOT NULL,
        "confidence" numeric(5,4),
        "model_name" character varying(150) NOT NULL,
        "model_version" character varying(150) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_predictions" PRIMARY KEY ("id"),
        CONSTRAINT "CK_predictions_confidence" CHECK ("confidence" IS NULL OR ("confidence" >= 0 AND "confidence" <= 1)),
        CONSTRAINT "FK_predictions_event" FOREIGN KEY ("event_id") REFERENCES "network_events"("id") ON DELETE CASCADE
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_predictions_event" ON "predictions" ("event_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_predictions_label" ON "predictions" ("predicted_label")`);
    await queryRunner.query(`CREATE INDEX "IDX_predictions_created" ON "predictions" ("created_at")`);

    await queryRunner.query(`
      CREATE TABLE "incidents" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "title" character varying(200) NOT NULL,
        "description" text,
        "severity" character varying(20) NOT NULL,
        "status" character varying(20) NOT NULL DEFAULT 'open',
        "event_id" uuid,
        "prediction_id" uuid,
        "created_by" uuid NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        "resolved_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "PK_incidents" PRIMARY KEY ("id"),
        CONSTRAINT "CK_incidents_severity" CHECK ("severity" IN ('low','medium','high','critical')),
        CONSTRAINT "CK_incidents_status" CHECK ("status" IN ('open','investigating','resolved','closed','reopened')),
        CONSTRAINT "FK_incidents_event" FOREIGN KEY ("event_id") REFERENCES "network_events"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_incidents_prediction" FOREIGN KEY ("prediction_id") REFERENCES "predictions"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_incidents_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_incidents_status" ON "incidents" ("status")`);
    await queryRunner.query(`CREATE INDEX "IDX_incidents_severity" ON "incidents" ("severity")`);
    await queryRunner.query(`CREATE INDEX "IDX_incidents_created" ON "incidents" ("created_at")`);

    await queryRunner.query(`
      CREATE TABLE "incident_assignments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "incident_id" uuid NOT NULL,
        "assignee_id" uuid NOT NULL,
        "assigned_by" uuid NOT NULL,
        "note" text,
        "assigned_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_incident_assignments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_assignments_incident" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_assignments_assignee" FOREIGN KEY ("assignee_id") REFERENCES "users"("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_assignments_assigner" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE RESTRICT
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_assignments_incident" ON "incident_assignments" ("incident_id")`);

    await queryRunner.query(`
      CREATE TABLE "incident_comments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "incident_id" uuid NOT NULL,
        "author_id" uuid NOT NULL,
        "body" text NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_incident_comments" PRIMARY KEY ("id"),
        CONSTRAINT "FK_comments_incident" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_comments_author" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_comments_incident" ON "incident_comments" ("incident_id")`);

    await queryRunner.query(`
      CREATE TABLE "notifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "incident_id" uuid,
        "type" character varying(100) NOT NULL,
        "message" text NOT NULL,
        "is_read" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notifications" PRIMARY KEY ("id"),
        CONSTRAINT "FK_notifications_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_notifications_incident" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_notifications_user" ON "notifications" ("user_id")`);

    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "actor_id" uuid,
        "action" character varying(100) NOT NULL,
        "entity_type" character varying(100) NOT NULL,
        "entity_id" character varying(100),
        "metadata" jsonb,
        "ip_address" character varying(45),
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_audit_logs" PRIMARY KEY ("id"),
        CONSTRAINT "FK_audit_logs_actor" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await queryRunner.query(`CREATE INDEX "IDX_audit_actor" ON "audit_logs" ("actor_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_audit_action" ON "audit_logs" ("action")`);
    await queryRunner.query(`CREATE INDEX "IDX_audit_created" ON "audit_logs" ("created_at")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notifications"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "incident_comments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "incident_assignments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "incidents"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "predictions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "network_events"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "upload_batches"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "roles"`);
  }
}
