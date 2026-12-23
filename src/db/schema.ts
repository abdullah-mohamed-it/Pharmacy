import { relations } from 'drizzle-orm';
import { integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  role: text('role').notNull().default('member'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const pharmacyWorkspaces = pgTable('pharmacy_workspaces', {
  id: serial('id').primaryKey(),
  workspaceKey: text('workspace_key').notNull().unique(),
  stateJson: jsonb('state_json').notNull(),
  version: integer('version').notNull().default(1),
  updatedByUid: text('updated_by_uid').notNull().default(''),
  updatedByEmail: text('updated_by_email').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const workspaceAudit = pgTable('workspace_audit', {
  id: serial('id').primaryKey(),
  workspaceId: integer('workspace_id')
    .references(() => pharmacyWorkspaces.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  module: text('module').notNull().default('sync'),
  details: text('details').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  auditEntries: many(workspaceAudit),
}));

export const pharmacyWorkspacesRelations = relations(pharmacyWorkspaces, ({ many }) => ({
  auditEntries: many(workspaceAudit),
}));

export const workspaceAuditRelations = relations(workspaceAudit, ({ one }) => ({
  workspace: one(pharmacyWorkspaces, {
    fields: [workspaceAudit.workspaceId],
    references: [pharmacyWorkspaces.id],
  }),
  actor: one(users, {
    fields: [workspaceAudit.userId],
    references: [users.id],
  }),
}));
