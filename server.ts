import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeDatabase, ensureDatabaseSchema } from './src/db/index.ts';
import {
  getOrCreateUser,
  getRecentAudit,
  getWorkspaceState,
  getWorkspaceVersion,
  saveWorkspaceState,
} from './src/db/users.ts';
import {
  type AuthRequest,
  clearSessionCookie,
  createSessionToken,
  requireAuth,
  setSessionCookie,
  verifyPasswordTimingSafe,
} from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] || 3000);
const DEFAULT_WORKSPACE = 'default';

interface StoredAppUser {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: string;
  branch?: string;
  active?: boolean;
  initials?: string;
}

function sanitizeWorkspaceKey(raw: unknown): string {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!val) return DEFAULT_WORKSPACE;
  const cleaned = val.replace(/[^a-z0-9_-]/g, '').slice(0, 64);
  return cleaned || DEFAULT_WORKSPACE;
}

app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '15mb' }));

// Public health probe
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'artech-pharmacy-api',
    database: 'sqlite',
    timestamp: new Date().toISOString(),
  });
});

// Direct username/email + password login backed by built-in SQLite workspace users
app.post('/api/auth/login', async (req: Request, res: Response) => {
  try {
    const body = req.body as { email?: unknown; password?: unknown; workspace?: unknown } | null;
    const rawEmail = typeof body?.email === 'string' ? body.email.trim() : '';
    const rawPassword = typeof body?.password === 'string' ? body.password : '';
    const workspaceKey = sanitizeWorkspaceKey(body?.workspace);

    if (!rawEmail || !rawPassword) {
      res.status(400).json({ error: 'يرجى إدخال اسم المستخدم وكلمة المرور' });
      return;
    }

    const ws = await getWorkspaceState(workspaceKey);
    const stateObj = (ws?.stateJson && typeof ws.stateJson === 'object' ? ws.stateJson : null) as
      | { users?: StoredAppUser[] }
      | null;
    const usersList: StoredAppUser[] = Array.isArray(stateObj?.users) ? stateObj!.users : [];
    const needle = rawEmail.toLowerCase();

    let matched = usersList.find(
      (u) => u.email?.toLowerCase() === needle || u.name?.toLowerCase() === needle
    );

    if (matched) {
      if (matched.active === false) {
        res.status(403).json({ error: 'هذا الحساب معطّل حالياً — تواصل مع مدير النظام' });
        return;
      }
      const storedPassword = typeof matched.password === 'string' ? matched.password : '';
      const envAdminPassword = process.env['ADMIN_BOOTSTRAP_PASSWORD'] || '';
      const expected = storedPassword
        ? storedPassword
        : matched.role === 'admin' && envAdminPassword
          ? envAdminPassword
          : '123456';
      if (!verifyPasswordTimingSafe(rawPassword, expected)) {
        res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
        return;
      }
    } else if (usersList.length === 0) {
      // First-run bootstrap before workspace seed exists in SQLite
      const bootstrapEmail = (process.env['ADMIN_BOOTSTRAP_EMAIL'] || 'admin@artech-pharma.com').toLowerCase();
      const bootstrapPwd = process.env['ADMIN_BOOTSTRAP_PASSWORD'] || '123456';
      if (
        needle === bootstrapEmail &&
        verifyPasswordTimingSafe(rawPassword, bootstrapPwd)
      ) {
        matched = {
          id: 'u-admin',
          name: 'د. أحمد المنصور',
          email: bootstrapEmail,
          role: 'admin',
          branch: 'الفرع الرئيسي',
          active: true,
          initials: 'أم',
        };
      } else {
        res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
        return;
      }
    } else {
      res.status(401).json({ error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
      return;
    }

    const uid = `app:${matched.id}`;
    await getOrCreateUser(uid, matched.email, matched.name);
    const token = createSessionToken({
      uid,
      email: matched.email,
      name: matched.name,
      role: matched.role,
    });
    setSessionCookie(req, res, token);

    res.json({
      ok: true,
      token,
      user: {
        id: matched.id,
        name: matched.name,
        email: matched.email,
        role: matched.role,
        branch: matched.branch || 'الفرع الرئيسي',
        initials: matched.initials || 'AR',
      },
    });
  } catch (error: unknown) {
    console.error('Login failed:', error);
    res.status(500).json({ error: 'تعذر تسجيل الدخول حالياً — حاول مرة أخرى' });
  }
});

// Verify active session (HttpOnly cookie or Bearer token) across page reloads
app.get('/api/auth/session', requireAuth, (req: AuthRequest, res: Response) => {
  const rawUid = req.user?.uid || '';
  const appUserId = rawUid.startsWith('app:') ? rawUid.slice(4) : '';
  res.json({
    ok: true,
    user: {
      id: appUserId,
      uid: rawUid,
      email: req.user?.email || '',
      name: typeof req.user?.name === 'string' ? req.user.name : '',
      role: typeof (req.user as { role?: unknown } | undefined)?.role === 'string'
        ? (req.user as { role?: string }).role
        : 'member',
    },
  });
});

// Clear HttpOnly session cookie on sign out
app.post('/api/auth/logout', (req: Request, res: Response) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// Sync authenticated user into Cloud SQL users table
app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const name = typeof req.user!.name === 'string' ? req.user!.name : '';
    const user = await getOrCreateUser(uid, email, name);
    res.json({ user });
  } catch (error: unknown) {
    console.error('Failed to sync user:', error);
    const message = error instanceof Error ? error.message : 'Failed to load profile';
    res.status(500).json({ error: message });
  }
});

// Lightweight version check for multi-user real-time polling
app.get('/api/state/version', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const workspaceKey = sanitizeWorkspaceKey(req.query['workspace']);
    const meta = await getWorkspaceVersion(workspaceKey);
    res.json({
      workspaceKey,
      exists: Boolean(meta),
      version: meta?.version ?? 0,
      updatedByEmail: meta?.updatedByEmail ?? '',
      updatedAt: meta?.updatedAt ?? null,
    });
  } catch (error: unknown) {
    console.error('Failed to fetch workspace version:', error);
    const message = error instanceof Error ? error.message : 'Failed to check version';
    res.status(500).json({ error: message });
  }
});

// Load full shared pharmacy state from Cloud SQL
app.get('/api/state', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const name = typeof req.user!.name === 'string' ? req.user!.name : '';
    await getOrCreateUser(uid, email, name);

    const workspaceKey = sanitizeWorkspaceKey(req.query['workspace']);
    const ws = await getWorkspaceState(workspaceKey);

    if (!ws) {
      res.json({ workspaceKey, empty: true, version: 0, state: null, updatedAt: null, updatedByEmail: '' });
      return;
    }

    res.json({
      workspaceKey: ws.workspaceKey,
      empty: false,
      version: ws.version,
      state: ws.stateJson,
      updatedAt: ws.updatedAt,
      updatedByEmail: ws.updatedByEmail,
    });
  } catch (error: unknown) {
    console.error('Failed to fetch workspace state:', error);
    const message = error instanceof Error ? error.message : 'Failed to fetch data';
    res.status(500).json({ error: message });
  }
});

// Persist full shared pharmacy state to Cloud SQL
app.put('/api/state', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const name = typeof req.user!.name === 'string' ? req.user!.name : '';
    const dbUser = await getOrCreateUser(uid, email, name);

    const body = req.body as {
      workspace?: unknown;
      state?: unknown;
      action?: unknown;
      module?: unknown;
      details?: unknown;
    } | null;

    if (!body || typeof body !== 'object' || !body.state || typeof body.state !== 'object' || Array.isArray(body.state)) {
      res.status(400).json({ error: 'Invalid state payload' });
      return;
    }

    const workspaceKey = sanitizeWorkspaceKey(body.workspace);
    const saved = await saveWorkspaceState({
      workspaceKey,
      stateJson: body.state as Record<string, unknown>,
      actorUserId: dbUser.id,
      actorUid: uid,
      actorEmail: dbUser.email,
      action: typeof body.action === 'string' ? body.action : undefined,
      module: typeof body.module === 'string' ? body.module : undefined,
      details: typeof body.details === 'string' ? body.details : undefined,
    });

    res.json({
      ok: true,
      workspaceKey: saved.workspaceKey,
      version: saved.version,
      updatedAt: saved.updatedAt,
      updatedByEmail: saved.updatedByEmail,
    });
  } catch (error: unknown) {
    console.error('Failed to save workspace state:', error);
    const message = error instanceof Error ? error.message : 'Failed to save data';
    res.status(500).json({ error: message });
  }
});

// Recent server-side sync audit log
app.get('/api/audit', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const workspaceKey = sanitizeWorkspaceKey(req.query['workspace']);
    const limit = Number(req.query['limit'] || 50);
    const entries = await getRecentAudit(workspaceKey, limit);
    res.json({ workspaceKey, entries });
  } catch (error: unknown) {
    console.error('Failed to fetch audit log:', error);
    const message = error instanceof Error ? error.message : 'Failed to load audit log';
    res.status(500).json({ error: message });
  }
});

// Serve Angular SPA static output from dist/
const distDir = path.resolve(__dirname, 'dist');
if (existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: '1h', index: false }));
  app.get('/{*splat}', (_req: Request, res: Response) => {
    const indexPath = path.join(distDir, 'index.html');
    if (existsSync(indexPath)) {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexPath);
    } else {
      res.status(503).send('Application bundle not found. Run "npm run build" first.');
    }
  });
} else {
  app.get('/{*splat}', (_req: Request, res: Response) => {
    res.status(503).send('Application bundle not found. Run "npm run build" first.');
  });
}

const server = app.listen(PORT, '0.0.0.0', () => {
  ensureDatabaseSchema();
  console.log(`ARTech Pharmacy server listening on http://0.0.0.0:${PORT} (SQLite ready)`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}, closing server and SQLite database...`);
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
  setTimeout(() => {
    closeDatabase();
    process.exit(1);
  }, 5000).unref();
}

process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));
