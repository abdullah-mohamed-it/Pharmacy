import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function buildPoolConfig(): PoolConfig {
  const sslEnabled = process.env['SQL_SSL'] === 'true';
  const sslConfig = sslEnabled
    ? { rejectUnauthorized: process.env['SQL_SSL_INSECURE'] !== 'true' }
    : undefined;

  const databaseUrl = process.env['DATABASE_URL']?.trim();
  if (databaseUrl) {
    return {
      connectionString: databaseUrl,
      ...(sslConfig ? { ssl: sslConfig } : {}),
      max: 10,
      connectionTimeoutMillis: 15000,
    };
  }

  return {
    host: process.env['SQL_HOST'],
    port: Number(process.env['SQL_PORT'] || 5432),
    user: process.env['SQL_USER'],
    password: process.env['SQL_PASSWORD'],
    database: process.env['SQL_DB_NAME'],
    ...(sslConfig ? { ssl: sslConfig } : {}),
    max: 10,
    connectionTimeoutMillis: 15000,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

export async function ensureDatabaseSchema(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(`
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
    `);
  } finally {
    client.release();
  }
}
