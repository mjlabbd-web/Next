import 'dotenv/config';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { store } from './server/store';

interface AuthedSocket extends WebSocket {
  role?: 'user' | 'admin' | 'public';
  userUid?: string;
  isAlive?: boolean;
}

interface AuthedRequest extends Request {
  sessionToken?: string;
  userUid?: string;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_COOKIE_NAME = 'nextearn_session';

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie || '';
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function extractToken(req: Request): string {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  const cookies = parseCookies(req);
  return cookies[SESSION_COOKIE_NAME] || '';
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').includes('https');
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    path: '/',
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').includes('https');
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    path: '/',
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
  });
}

const asyncHandler =
  (fn: (req: AuthedRequest, res: Response, next: NextFunction) => Promise<void>) =>
  (req: AuthedRequest, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch((err) => {
      console.error('[Nextearn] Route error:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Server error. Please try again.' });
      }
    });
  };

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url || '').split('?')[0];
    if (urlPath === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (IS_PROD) {
      socket.destroy();
    }
  });

  const sendJson = (ws: WebSocket, payload: unknown) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const broadcastAll = (payload: unknown) => {
    for (const client of wss.clients) {
      sendJson(client, payload);
    }
  };

  const broadcastToUser = (uid: string, payload: unknown) => {
    for (const client of wss.clients) {
      const sock = client as AuthedSocket;
      if (sock.role === 'user' && sock.userUid === uid) {
        sendJson(sock, payload);
      }
    }
  };

  const broadcastToAdmins = (payload: unknown) => {
    for (const client of wss.clients) {
      const sock = client as AuthedSocket;
      if (sock.role === 'admin') {
        sendJson(sock, payload);
      }
    }
  };

  await store.init((event, meta) => {
    if (event === 'settings') {
      void store.getSettings().then((settings) => {
        broadcastAll({ type: 'settings:updated', settings });
        broadcastToAdmins({ type: 'admin:refresh' });
      });
    } else if (event === 'plans') {
      void store.getPlans().then((plans) => {
        broadcastAll({ type: 'plans:updated', plans });
        broadcastToAdmins({ type: 'admin:refresh' });
      });
    } else if (event === 'notices') {
      void store.getNotices().then((notices) => {
        broadcastAll({ type: 'notices:updated', notices });
        broadcastToAdmins({ type: 'admin:refresh' });
      });
    } else if (event === 'user') {
      const uid = (meta as { uid?: string } | undefined)?.uid;
      if (uid) {
        void store.getUserState(uid).then((userState) => {
          if (userState) {
            broadcastToUser(uid, { type: 'user:state', state: userState });
          }
        });
      }
      broadcastToAdmins({ type: 'admin:refresh' });
    } else if (event === 'transactions') {
      const uid = (meta as { uid?: string } | undefined)?.uid;
      if (uid) {
        void store.getUserState(uid).then((userState) => {
          if (userState) {
            broadcastToUser(uid, { type: 'user:state', state: userState });
          }
        });
      }
      void store.getRecentLiveActivity().then((liveActivity) => {
        broadcastAll({ type: 'activity:sync', liveActivity });
      });
      broadcastToAdmins({ type: 'admin:refresh' });
    }
  });

  wss.on('connection', (ws: AuthedSocket) => {
    ws.role = 'public';
    ws.isAlive = true;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          token?: string;
        };
        if (msg.type === 'auth' && msg.token) {
          const sess = await store.getSession(msg.token);
          if (sess && sess.role === 'user' && sess.userUid) {
            ws.role = 'user';
            ws.userUid = sess.userUid;
            sendJson(ws, { type: 'ws:ready', role: 'user', uid: sess.userUid });
          }
        } else if (msg.type === 'auth_admin' && msg.token) {
          const sess = await store.getSession(msg.token);
          if (sess && sess.role === 'admin') {
            ws.role = 'admin';
            sendJson(ws, { type: 'ws:ready', role: 'admin' });
          }
        }
      } catch {
        // ignore malformed ws frames
      }
    });
  });

  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      const sock = client as AuthedSocket;
      if (sock.isAlive === false) {
        sock.terminate();
        continue;
      }
      sock.isAlive = false;
      sock.ping();
    }
  }, 30000);

  wss.on('close', () => clearInterval(heartbeat));

  /* ── Auth Middlewares ──────────────────────────────────────── */
  const requireUser = asyncHandler(async (req: AuthedRequest, res: Response, next: NextFunction) => {
    const token = extractToken(req);
    const session = await store.getSession(token);
    if (!session || session.role !== 'user' || !session.userUid) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    req.sessionToken = token;
    req.userUid = session.userUid;
    next();
  });

  const requireAdmin = asyncHandler(async (req: AuthedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const session = await store.getSession(token);
    if (!session || session.role !== 'admin') {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }
    req.sessionToken = token;
    next();
  });

  /* ── Health & Public Config ────────────────────────────────── */
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      storage: store.isSupabaseEnabled() ? 'supabase' : 'local',
    });
  });

  app.get(
    '/api/public/config',
    asyncHandler(async (_req, res) => {
      const [settings, plans, notices, messages, liveActivity] = await Promise.all([
        store.getSettings(),
        store.getPlans(),
        store.getNotices(),
        store.getMessages(),
        store.getRecentLiveActivity(),
      ]);
      res.json({
        settings,
        plans,
        notices,
        messages,
        liveActivity,
        wsEnabled: true,
        realtime: store.getRealtimePublicConfig(),
      });
    })
  );

  /* ── User Authentication (No Demo Account) ─────────────────── */
  app.get(
    '/api/auth/session',
    asyncHandler(async (req, res) => {
      const token = extractToken(req);
      if (!token) {
        res.status(401).json({ error: 'Not authenticated' });
        return;
      }
      const sess = await store.getSession(token);
      if (!sess || sess.role !== 'user' || !sess.userUid) {
        res.status(401).json({ error: 'Invalid session' });
        return;
      }
      const state = await store.getUserState(sess.userUid);
      if (!state) {
        res.status(401).json({ error: 'User not found' });
        return;
      }
      res.json({ token, state });
    })
  );

  app.post(
    '/api/auth/register',
    asyncHandler(async (req, res) => {
      const { phone, countryCode, password, name, inviteCode } = req.body ?? {};
      const result = await store.registerUser({
        phone: String(phone ?? ''),
        countryCode: String(countryCode ?? '+880'),
        password: String(password ?? ''),
        name: typeof name === 'string' ? name : undefined,
        inviteCode: typeof inviteCode === 'string' ? inviteCode : undefined,
      });

      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      const token = await store.createSession('user', result.user.id);
      const state = await store.getUserState(result.user.id);
      setSessionCookie(req, res, token);
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ token, state });
    })
  );

  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const { phone, password } = req.body ?? {};
      const result = await store.loginUser(String(phone ?? ''), String(password ?? ''));
      if (!result.ok) {
        res.status(result.banned ? 403 : 401).json({
          error: result.error,
          banned: result.banned,
        });
        return;
      }
      const token = await store.createSession('user', result.user.id);
      const state = await store.getUserState(result.user.id);
      setSessionCookie(req, res, token);
      res.json({ token, state });
    })
  );

  app.post(
    '/api/auth/logout',
    asyncHandler(async (req, res) => {
      const token = extractToken(req);
      if (token) {
        await store.deleteSession(token);
      }
      clearSessionCookie(req, res);
      res.json({ ok: true });
    })
  );

  /* ── User Actions ──────────────────────────────────────────── */
  app.get(
    '/api/user/state',
    requireUser,
    asyncHandler(async (req: AuthedRequest, res) => {
      const state = await store.getUserState(req.userUid!);
      if (!state) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }
      res.json({ state });
    })
  );

  app.post(
    '/api/user/deposit',
    requireUser,
    asyncHandler(async (req: AuthedRequest, res) => {
      const amount = Number(req.body?.amount);
      const method = req.body?.method === 'NAGAD' ? 'NAGAD' : 'BKASH';
      const trxId = String(req.body?.trxId ?? '');

      const result = await store.submitDeposit(req.userUid!, amount, method, trxId);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      const state = await store.getUserState(req.userUid!);
      broadcastAll({ type: 'activity:created', activity: result.activity });
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ state, record: result.record });
    })
  );

  app.post(
    '/api/user/withdraw',
    requireUser,
    asyncHandler(async (req: AuthedRequest, res) => {
      const amount = Number(req.body?.amount);
      const method = String(req.body?.method ?? 'bKash');
      const accountNumber = String(req.body?.accountNumber ?? '');

      const result = await store.submitWithdraw(
        req.userUid!,
        amount,
        method,
        accountNumber
      );
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      const state = await store.getUserState(req.userUid!);
      broadcastAll({ type: 'activity:created', activity: result.activity });
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ state, record: result.record });
    })
  );

  app.post(
    '/api/user/plans/buy',
    requireUser,
    asyncHandler(async (req: AuthedRequest, res) => {
      const planId = String(req.body?.planId ?? '');
      const result = await store.buyPlan(req.userUid!, planId);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      const state = await store.getUserState(req.userUid!);
      const plans = await store.getPlans();
      broadcastAll({ type: 'plans:updated', plans });

      for (const ref of result.referrerUpdates) {
        const refState = await store.getUserState(ref.uid);
        if (refState) {
          broadcastToUser(ref.uid, { type: 'user:state', state: refState });
        }
        broadcastAll({ type: 'activity:created', activity: ref.activity });
      }

      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ state });
    })
  );

  app.post(
    '/api/user/plans/claim',
    requireUser,
    asyncHandler(async (req: AuthedRequest, res) => {
      const activePlanId = String(req.body?.activePlanId ?? '');
      const result = await store.claimDailyProfit(req.userUid!, activePlanId);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      const state = await store.getUserState(req.userUid!);
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ state, record: result.record });
    })
  );

  app.post(
    '/api/user/wallets',
    requireUser,
    asyncHandler(async (req: AuthedRequest, res) => {
      const { provider, accountName, accountNumber, bankName } = req.body ?? {};
      if (!accountName || !accountNumber) {
        res.status(400).json({ error: 'Account name and number are required.' });
        return;
      }
      const validProviders = ['bKash', 'Nagad', 'Rocket', 'Bank'];
      const safeProvider = validProviders.includes(provider) ? provider : 'bKash';
      await store.addWallet(req.userUid!, {
        provider: safeProvider,
        accountName: String(accountName),
        accountNumber: String(accountNumber),
        bankName: bankName ? String(bankName) : undefined,
      });
      const state = await store.getUserState(req.userUid!);
      res.json({ state });
    })
  );

  app.delete(
    '/api/user/wallets/:id',
    requireUser,
    asyncHandler(async (req: AuthedRequest, res) => {
      await store.deleteWallet(req.userUid!, String(req.params.id));
      const state = await store.getUserState(req.userUid!);
      res.json({ state });
    })
  );

  app.post(
    '/api/user/messages',
    requireUser,
    asyncHandler(async (req: AuthedRequest, res) => {
      const text = String(req.body?.message ?? '').trim();
      if (!text) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }
      const msg = await store.addCommunityMessage(req.userUid!, text);
      if (!msg) {
        res.status(403).json({ error: 'Unable to send message.' });
        return;
      }
      const messages = await store.getMessages();
      broadcastAll({ type: 'messages:updated', messages });
      res.json({ messages });
    })
  );

  app.post(
    '/api/user/gift-code/redeem',
    requireUser,
    asyncHandler(async (req: AuthedRequest, res) => {
      const code = String(req.body?.code ?? '');
      const result = await store.redeemGiftCode(req.userUid!, code);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      const state = await store.getUserState(req.userUid!);
      if (state) {
        broadcastToUser(req.userUid!, { type: 'user:state', state });
      }
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ ok: true, amount: result.amount, record: result.record, state });
    })
  );

  /* ── Admin Panel Endpoints ─────────────────────────────────── */
  app.get(
    '/api/admin/auth/status',
    asyncHandler(async (req, res) => {
      const status = await store.getAdminAuthStatus();
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      const sess = token ? await store.getSession(token) : null;
      res.json({
        configured: status.configured,
        envConfigured: status.envConfigured,
        authenticated: Boolean(sess && sess.role === 'admin'),
      });
    })
  );

  app.post(
    '/api/admin/auth/setup',
    asyncHandler(async (req, res) => {
      const passcode = String(req.body?.passcode ?? '');
      const setupRes = await store.claimAdminPasscode(passcode);
      if (!setupRes.ok) {
        res.status(400).json({ error: setupRes.error });
        return;
      }
      const token = await store.createSession('admin');
      res.json({ ok: true, token });
    })
  );

  app.post(
    '/api/admin/auth/login',
    asyncHandler(async (req, res) => {
      const passcode = String(req.body?.passcode ?? '');
      const status = await store.getAdminAuthStatus();
      if (!status.configured) {
        res.status(400).json({ error: 'Admin passcode not set up yet.' });
        return;
      }
      const valid = await store.verifyAdminPasscode(passcode);
      if (!valid) {
        res.status(401).json({ error: 'Invalid admin passcode.' });
        return;
      }
      const token = await store.createSession('admin');
      res.json({ ok: true, token });
    })
  );

  app.post(
    '/api/admin/auth/logout',
    asyncHandler(async (req, res) => {
      const header = req.headers.authorization || '';
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      if (token) await store.deleteSession(token);
      res.json({ ok: true });
    })
  );

  app.get(
    '/api/admin/dashboard',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const dashboard = await store.getAdminDashboard(q);
      res.json(dashboard);
    })
  );

  app.put(
    '/api/admin/settings',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const updated = await store.updateSettings(req.body ?? {});
      const notices = await store.getNotices();
      broadcastAll({ type: 'settings:updated', settings: updated });
      broadcastAll({ type: 'notices:updated', notices });
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ ok: true, settings: updated, notices });
    })
  );

  app.put(
    '/api/admin/plans/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const updated = await store.updatePlan(String(req.params.id), req.body ?? {});
      if (!updated) {
        res.status(404).json({ error: 'Plan not found.' });
        return;
      }
      const plans = await store.getPlans();
      broadcastAll({ type: 'plans:updated', plans });
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ ok: true, plan: updated, plans });
    })
  );

  app.get(
    '/api/admin/users/:uid',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const uid = String(req.params.uid).trim().toUpperCase();
      const userState = await store.getUserState(uid);
      if (!userState) {
        res.status(404).json({ error: 'User UID not found.' });
        return;
      }
      res.json({ ok: true, state: userState });
    })
  );

  app.post(
    '/api/admin/users/:uid/balance',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const uid = String(req.params.uid).trim().toUpperCase();
      const wallet =
        req.body?.wallet === 'profit' || req.body?.wallet === 'bonus'
          ? req.body.wallet
          : 'main';
      const operation = req.body?.operation === 'deduct' ? 'deduct' : 'add';
      const amount = Number(req.body?.amount);
      const note = typeof req.body?.note === 'string' ? req.body.note : undefined;

      const result = await store.adjustUserBalance(uid, wallet, operation, amount, note);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      const userState = await store.getUserState(result.user.id);
      if (userState) {
        broadcastToUser(result.user.id, { type: 'user:state', state: userState });
      }
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ ok: true, user: result.user });
    })
  );

  app.post(
    '/api/admin/users/:uid/ban',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const uid = String(req.params.uid).trim().toUpperCase();
      const isBanned = Boolean(req.body?.isBanned);

      const result = await store.setUserBan(uid, isBanned);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      const userState = await store.getUserState(result.user.id);
      if (userState) {
        broadcastToUser(result.user.id, { type: 'user:state', state: userState });
      }
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ ok: true, user: result.user });
    })
  );

  app.post(
    '/api/admin/transactions/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const txId = String(req.params.id);
      const action = req.body?.action === 'reject' ? 'reject' : 'approve';
      const result = await store.processTransaction(txId, action);
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      if (result.user) {
        const userState = await store.getUserState(result.user.id);
        if (userState) {
          broadcastToUser(result.user.id, { type: 'user:state', state: userState });
        }
      }
      if (result.activity) {
        broadcastAll({ type: 'activity:created', activity: result.activity });
      }
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ ok: true, record: result.record });
    })
  );

  app.get(
    '/api/admin/gift-codes',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      const giftCodes = await store.getGiftCodes();
      res.json({ ok: true, giftCodes });
    })
  );

  app.post(
    '/api/admin/gift-codes',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const result = await store.createGiftCode({
        code: String(req.body?.code ?? ''),
        amount: Number(req.body?.amount),
        maxLimit: Number(req.body?.maxLimit),
      });
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      const giftCodes = await store.getGiftCodes();
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ ok: true, giftCode: result.giftCode, giftCodes });
    })
  );

  app.delete(
    '/api/admin/gift-codes/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const result = await store.deleteGiftCode(String(req.params.id));
      if (!result.ok) {
        res.status(400).json({ error: result.error || 'Delete failed.' });
        return;
      }
      const giftCodes = await store.getGiftCodes();
      broadcastToAdmins({ type: 'admin:refresh' });
      res.json({ ok: true, giftCodes });
    })
  );

  /* ── Vite Middleware (Dev) or Static Dist (Prod) ───────────── */
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server,
          path: '__vite_hmr',
        },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App build not found.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Nextearn] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Nextearn] Fatal startup error:', err);
  process.exit(1);
});
