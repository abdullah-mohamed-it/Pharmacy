import { getDatabase } from './index.ts';

export interface DbUserRow {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbWorkspaceMeta {
  id: number;
  workspaceKey: string;
  version: number;
  updatedByEmail: string;
  updatedAt: string;
}

export interface DbWorkspaceState extends DbWorkspaceMeta {
  stateJson: Record<string, unknown>;
  updatedByUid: string;
}

export interface DbAuditEntry {
  id: number;
  action: string;
  module: string;
  details: string;
  actorEmail: string | null;
  createdAt: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

export async function getOrCreateUser(uid: string, email: string, displayName = ''): Promise<DbUserRow> {
  try {
    const db = getDatabase();
    const safeEmail = email.trim() || `${uid}@firebase.local`;
    const safeName = displayName.trim();
    const now = nowIso();

    const stmt = db.prepare(`
      INSERT INTO users (uid, email, display_name, role, created_at, updated_at)
      VALUES (?, ?, ?, 'member', ?, ?)
      ON CONFLICT(uid) DO UPDATE SET
        email = excluded.email,
        display_name = CASE WHEN excluded.display_name <> '' THEN excluded.display_name ELSE users.display_name END,
        updated_at = excluded.updated_at
      RETURNING
        id,
        uid,
        email,
        display_name AS displayName,
        role,
        created_at AS createdAt,
        updated_at AS updatedAt
    `);

    const row = stmt.get(uid, safeEmail, safeName, now, now) as unknown as DbUserRow | undefined;
    if (!row) {
      throw new Error('Failed to upsert user record.');
    }
    return row;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getWorkspaceVersion(workspaceKey: string): Promise<DbWorkspaceMeta | null> {
  try {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT
        id,
        workspace_key AS workspaceKey,
        version,
        updated_by_email AS updatedByEmail,
        updated_at AS updatedAt
      FROM pharmacy_workspaces
      WHERE workspace_key = ?
      LIMIT 1
    `);
    const row = stmt.get(workspaceKey) as unknown as DbWorkspaceMeta | undefined;
    return row ?? null;
  } catch (error) {
    console.error('Database workspace version read failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getWorkspaceState(workspaceKey: string): Promise<DbWorkspaceState | null> {
  try {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT
        id,
        workspace_key AS workspaceKey,
        state_json AS rawStateJson,
        version,
        updated_by_uid AS updatedByUid,
        updated_by_email AS updatedByEmail,
        updated_at AS updatedAt
      FROM pharmacy_workspaces
      WHERE workspace_key = ?
      LIMIT 1
    `);
    const row = stmt.get(workspaceKey) as
      | (Omit<DbWorkspaceState, 'stateJson'> & { rawStateJson: string })
      | undefined;

    if (!row) return null;

    let parsedState: Record<string, unknown> = {};
    try {
      const parsed = JSON.parse(row.rawStateJson);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        parsedState = parsed as Record<string, unknown>;
      }
    } catch {
      parsedState = {};
    }

    return {
      id: row.id,
      workspaceKey: row.workspaceKey,
      stateJson: parsedState,
      version: row.version,
      updatedByUid: row.updatedByUid,
      updatedByEmail: row.updatedByEmail,
      updatedAt: row.updatedAt,
    };
  } catch (error) {
    console.error('Database workspace state read failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function saveWorkspaceState(params: {
  workspaceKey: string;
  stateJson: Record<string, unknown>;
  actorUserId: number;
  actorUid: string;
  actorEmail: string;
  action?: string;
  module?: string;
  details?: string;
}): Promise<DbWorkspaceMeta> {
  const db = getDatabase();
  const now = nowIso();
  const serializedState = JSON.stringify(params.stateJson);

  db.exec('BEGIN IMMEDIATE');
  try {
    const upsertStmt = db.prepare(`
      INSERT INTO pharmacy_workspaces (
        workspace_key,
        state_json,
        version,
        updated_by_uid,
        updated_by_email,
        updated_at
      )
      VALUES (?, ?, 1, ?, ?, ?)
      ON CONFLICT(workspace_key) DO UPDATE SET
        state_json = excluded.state_json,
        version = pharmacy_workspaces.version + 1,
        updated_by_uid = excluded.updated_by_uid,
        updated_by_email = excluded.updated_by_email,
        updated_at = excluded.updated_at
      RETURNING
        id,
        workspace_key AS workspaceKey,
        version,
        updated_by_email AS updatedByEmail,
        updated_at AS updatedAt
    `);

    const saved = upsertStmt.get(
      params.workspaceKey,
      serializedState,
      params.actorUid,
      params.actorEmail,
      now,
    ) as unknown as DbWorkspaceMeta | undefined;

    if (!saved) {
      throw new Error('Workspace upsert returned no row.');
    }

    if (params.action) {
      const auditStmt = db.prepare(`
        INSERT INTO workspace_audit (workspace_id, user_id, action, module, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      auditStmt.run(
        saved.id,
        params.actorUserId,
        params.action.slice(0, 120),
        (params.module || 'sync').slice(0, 80),
        (params.details || '').slice(0, 500),
        now,
      );
    }

    db.exec('COMMIT');
    return saved;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure if transaction already aborted
    }
    console.error('Database workspace save failed:', error);
    throw new Error('Database save failed. Please try again later.', { cause: error });
  }
}

export async function getRecentAudit(workspaceKey: string, limit = 50): Promise<DbAuditEntry[]> {
  try {
    const db = getDatabase();
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    const stmt = db.prepare(`
      SELECT
        a.id,
        a.action,
        a.module,
        a.details,
        u.email AS actorEmail,
        a.created_at AS createdAt
      FROM workspace_audit a
      INNER JOIN pharmacy_workspaces w ON a.workspace_id = w.id
      LEFT JOIN users u ON a.user_id = u.id
      WHERE w.workspace_key = ?
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ?
    `);
    return stmt.all(workspaceKey, safeLimit) as unknown as DbAuditEntry[];
  } catch (error) {
    console.error('Database audit query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
