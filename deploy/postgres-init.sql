-- ARTech Pharmacy Management System - PostgreSQL Schema
-- Safe to run multiple times (idempotent). Matches src/db/schema.ts.

CREATE TABLE IF NOT EXISTS "users" (
  "id" serial PRIMARY KEY NOT NULL,
  "uid" text NOT NULL UNIQUE,
  "email" text NOT NULL,
  "display_name" text DEFAULT '' NOT NULL,
  "role" text DEFAULT 'member' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "pharmacy_workspaces" (
  "id" serial PRIMARY KEY NOT NULL,
  "workspace_key" text NOT NULL UNIQUE,
  "state_json" jsonb NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  "updated_by_uid" text DEFAULT '' NOT NULL,
  "updated_by_email" text DEFAULT '' NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "workspace_audit" (
  "id" serial PRIMARY KEY NOT NULL,
  "workspace_id" integer NOT NULL REFERENCES "pharmacy_workspaces"("id") ON DELETE cascade,
  "user_id" integer REFERENCES "users"("id") ON DELETE set null,
  "action" text NOT NULL,
  "module" text DEFAULT 'sync' NOT NULL,
  "details" text DEFAULT '' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "idx_workspace_audit_workspace_created"
  ON "workspace_audit" ("workspace_id", "created_at" DESC);
