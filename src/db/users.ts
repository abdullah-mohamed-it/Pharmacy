import { desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { pharmacyWorkspaces, users, workspaceAudit } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const safeEmail = email.trim() || `${uid}@firebase.local`;
    const safeName = displayName.trim();
    const result = await db
      .insert(users)
      .values({ uid, email: safeEmail, displayName: safeName })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: safeEmail,
          ...(safeName ? { displayName: safeName } : {}),
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getWorkspaceVersion(workspaceKey: string) {
  try {
    const rows = await db
      .select({
        id: pharmacyWorkspaces.id,
        workspaceKey: pharmacyWorkspaces.workspaceKey,
        version: pharmacyWorkspaces.version,
        updatedByEmail: pharmacyWorkspaces.updatedByEmail,
        updatedAt: pharmacyWorkspaces.updatedAt,
      })
      .from(pharmacyWorkspaces)
      .where(eq(pharmacyWorkspaces.workspaceKey, workspaceKey))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database workspace version read failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getWorkspaceState(workspaceKey: string) {
  try {
    const rows = await db
      .select({
        id: pharmacyWorkspaces.id,
        workspaceKey: pharmacyWorkspaces.workspaceKey,
        stateJson: pharmacyWorkspaces.stateJson,
        version: pharmacyWorkspaces.version,
        updatedByUid: pharmacyWorkspaces.updatedByUid,
        updatedByEmail: pharmacyWorkspaces.updatedByEmail,
        updatedAt: pharmacyWorkspaces.updatedAt,
      })
      .from(pharmacyWorkspaces)
      .where(eq(pharmacyWorkspaces.workspaceKey, workspaceKey))
      .limit(1);
    return rows[0] ?? null;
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
}) {
  try {
    const now = new Date();
    const upserted = await db
      .insert(pharmacyWorkspaces)
      .values({
        workspaceKey: params.workspaceKey,
        stateJson: params.stateJson,
        version: 1,
        updatedByUid: params.actorUid,
        updatedByEmail: params.actorEmail,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: pharmacyWorkspaces.workspaceKey,
        set: {
          stateJson: params.stateJson,
          version: sql`${pharmacyWorkspaces.version} + 1`,
          updatedByUid: params.actorUid,
          updatedByEmail: params.actorEmail,
          updatedAt: now,
        },
      })
      .returning({
        id: pharmacyWorkspaces.id,
        workspaceKey: pharmacyWorkspaces.workspaceKey,
        version: pharmacyWorkspaces.version,
        updatedByEmail: pharmacyWorkspaces.updatedByEmail,
        updatedAt: pharmacyWorkspaces.updatedAt,
      });

    const saved = upserted[0];

    if (saved && params.action) {
      await db.insert(workspaceAudit).values({
        workspaceId: saved.id,
        userId: params.actorUserId,
        action: params.action.slice(0, 120),
        module: (params.module || 'sync').slice(0, 80),
        details: (params.details || '').slice(0, 500),
      });
    }

    return saved;
  } catch (error) {
    console.error('Database workspace save failed:', error);
    throw new Error('Database save failed. Please try again later.', { cause: error });
  }
}

export async function getRecentAudit(workspaceKey: string, limit = 50) {
  try {
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);
    return await db
      .select({
        id: workspaceAudit.id,
        action: workspaceAudit.action,
        module: workspaceAudit.module,
        details: workspaceAudit.details,
        actorEmail: users.email,
        createdAt: workspaceAudit.createdAt,
      })
      .from(workspaceAudit)
      .innerJoin(pharmacyWorkspaces, eq(workspaceAudit.workspaceId, pharmacyWorkspaces.id))
      .leftJoin(users, eq(workspaceAudit.userId, users.id))
      .where(eq(pharmacyWorkspaces.workspaceKey, workspaceKey))
      .orderBy(desc(workspaceAudit.createdAt))
      .limit(safeLimit);
  } catch (error) {
    console.error('Database audit query failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
