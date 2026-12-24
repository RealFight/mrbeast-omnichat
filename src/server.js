import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv, ROOT_DIR } from './config/env.js';
import { loadKnowledgeBase, syncAll } from './collector/index.js';
import { startAutoSyncScheduler } from './collector/scheduler.js';
import { SUPPORTED_LANGUAGES } from './nlp/language.js';
import { generateChatResponse, streamChatResponse, synthesizeSpeechWav } from './nlp/chatbot.js';
import { generateCreatorTitleAnalysis, localizeCreatorContent, generateTriviaQuestion } from './nlp/studio.js';
import { createUsersStore, PRICING_PLANS, USERS_DB_PATH } from './store/usersStore.js';
import {
  createCheckout,
  createStripePortalSession,
  verifyStripeCheckoutSession,
  verifyStripeWebhookEvent
} from './billing/payments.js';
import { verifyGoogleIdToken } from './auth/googleAuth.js';

loadEnv();

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SESSION_COOKIE_NAME = 'mrbeast_bot_session';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png'
};

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders
  });
  res.end(body);
}

function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of String(cookieHeader || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[key] = val;
  }
  return cookies;
}

function buildSessionCookie(token, maxAgeSeconds = 60 * 60 * 24 * 30) {
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

async function readRawBody(req, maxBytes = 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) throw new Error('Request body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function readJsonBody(req, maxBytes = 1024 * 1024) {
  const raw = (await readRawBody(req, maxBytes)).trim();
  return raw ? JSON.parse(raw) : {};
}

function serveStatic(reqPath, res) {
  const safeRelative = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC_DIR, safeRelative);

  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(resolved).pipe(res);
}

function formatLimitErrorMessage(gate, currentUser) {
  if (gate.code === 'BASIC_LIMIT_REACHED') {
    return `Basic Tier daily limit (${gate.quota.limit} chats/day) reached. Upgrade to Pro ($${PRICING_PLANS.PRO_MONTHLY_PRICE_USD}/month) for unlimited chats.`;
  }
  if (currentUser.role === 'creator') {
    return `You used all ${PRICING_PLANS.CREATOR_FREE_PERMANENT_CHATS} permanent free Creator chats. Upgrade to Basic ($${PRICING_PLANS.BASIC_MONTHLY_PRICE_USD}/mo) or Pro ($${PRICING_PLANS.PRO_MONTHLY_PRICE_USD}/mo) to continue.`;
  }
  const resetDate = gate.quota.resetAt ? gate.quota.resetAt.slice(0, 10) : 'next week';
  return `You used all ${PRICING_PLANS.USER_WEEKLY_FREE_CHATS} temporary free chats for this 1-week window (resets ${resetDate}). Upgrade to Basic ($${PRICING_PLANS.BASIC_MONTHLY_PRICE_USD}/mo) or Pro ($${PRICING_PLANS.PRO_MONTHLY_PRICE_USD}/mo) to continue now.`;
}

/**
 * Creates the HTTP server instance (exported for testing).
 */
export function createAppServer({
  env = process.env,
  usersDbPath = USERS_DB_PATH,
  databaseUrl = env.DATABASE_URL || '',
  verifyGoogleToken = verifyGoogleIdToken,
  enableAutoSync = false
} = {}) {
  let kbCache = loadKnowledgeBase();
  let syncInProgress = null;
  const usersStore = createUsersStore(usersDbPath, env.SESSION_SECRET || null, databaseUrl, {
    adminEmail: env.ADMIN_EMAIL || env.OWNER_EMAIL || '',
    adminPassword: env.ADMIN_PASSWORD || ''
  });

  const stopScheduler = enableAutoSync
    ? startAutoSyncScheduler({
        getCurrentKb: () => kbCache,
        onSynced: (freshKb) => {
          kbCache = freshKb;
        }
      })
    : null;

  async function getAuthenticatedUser(req) {
    await usersStore.init();
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    const userId = usersStore.verifySessionToken(token);
    if (!userId) return null;
    return usersStore.findById(userId);
  }

  async function requireAdmin(req, res) {
    const currentUser = await getAuthenticatedUser(req);
    if (!currentUser) {
      sendJson(res, 401, { error: 'Sign in required.' });
      return null;
    }
    if (!currentUser.isAdmin && currentUser.role !== 'admin') {
      sendJson(res, 403, { error: 'Admin access required.' });
      return null;
    }
    return currentUser;
  }

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    try {
      if (req.method === 'GET' && url.pathname === '/api/health') {
        await usersStore.init();
        return sendJson(res, 200, {
          ok: true,
          appName: 'Mr. Beast Bot',
          lastSyncedAt: kbCache.lastSyncedAt,
          capabilities: {
            geminiAi: Boolean(env.GEMINI_API_KEY),
            geminiTts: Boolean(env.GEMINI_API_KEY),
            openAi: Boolean(env.OPENAI_API_KEY),
            youtubeApiV3: Boolean(env.YOUTUBE_API_KEY),
            xApiV2: Boolean(env.X_BEARER_TOKEN),
            metaGraphApi: Boolean(env.META_ACCESS_TOKEN),
            stripeBilling: Boolean(env.STRIPE_SECRET_KEY),
            stripeWebhook: Boolean(env.STRIPE_WEBHOOK_SECRET),
            googleSignIn: Boolean(env.GOOGLE_CLIENT_ID),
            postgresDb: usersStore.isPostgres
          }
        });
      }

      if (req.method === 'GET' && url.pathname === '/api/auth/me') {
        const currentUser = await getAuthenticatedUser(req);
        return sendJson(res, 200, {
          user: await usersStore.sanitizeUser(currentUser),
          pricing: PRICING_PLANS,
          paymentMode: env.STRIPE_SECRET_KEY ? 'stripe' : 'sandbox',
          googleClientId: env.GOOGLE_CLIENT_ID || null,
          creatorContactEmail: env.OWNER_EMAIL || null,
          supportEmail: env.SUPPORT_EMAIL || null
        });
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/register') {
        const body = await readJsonBody(req);
        try {
          const { user, token } = await usersStore.registerOrSignIn({
            email: body.email,
            password: body.password,
            name: body.name,
            role: body.role,
            mode: 'register'
          });
          return sendJson(
            res,
            201,
            { user: await usersStore.sanitizeUser(user) },
            { 'Set-Cookie': buildSessionCookie(token) }
          );
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        try {
          const { user, token } = await usersStore.registerOrSignIn({
            email: body.email,
            password: body.password,
            role: body.role,
            mode: 'login'
          });
          return sendJson(
            res,
            200,
            { user: await usersStore.sanitizeUser(user) },
            { 'Set-Cookie': buildSessionCookie(token) }
          );
        } catch (err) {
          return sendJson(res, 401, { error: err.message });
        }
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
        return sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildSessionCookie('', 0) });
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/google') {
        if (!env.GOOGLE_CLIENT_ID) {
          return sendJson(res, 503, {
            error: 'Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID in environment variables.'
          });
        }
        const body = await readJsonBody(req);
        try {
          const profile = await verifyGoogleToken(body.credential, env.GOOGLE_CLIENT_ID);
          const { user, token } = await usersStore.signInWithGoogle({
            email: profile.email,
            name: profile.name,
            googleSub: profile.sub,
            picture: profile.picture,
            role: body.role
          });
          return sendJson(
            res,
            200,
            { user: await usersStore.sanitizeUser(user) },
            { 'Set-Cookie': buildSessionCookie(token) }
          );
        } catch (err) {
          return sendJson(res, 401, { error: err.message });
        }
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/change-password') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Sign in required.' });
        const body = await readJsonBody(req);
        try {
          const updated = await usersStore.changePassword(currentUser.id, {
            currentPassword: body.currentPassword || '',
            newPassword: body.newPassword
          });
          return sendJson(res, 200, { ok: true, user: updated });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      // Admin Management Routes
      if (req.method === 'GET' && url.pathname === '/api/admin/overview') {
        const currentUser = await requireAdmin(req, res);
        if (!currentUser) return;
        const data = await usersStore.listAllUsersAndPayments();
        const stats = {
          totalUsers: data.users.length,
          admins: data.users.filter((u) => u.isAdmin).length,
          creators: data.users.filter((u) => u.role === 'creator').length,
          regularUsers: data.users.filter((u) => u.role === 'user').length,
          basicSubscribers: data.users.filter((u) => u.tier === 'basic' && !u.isAdmin).length,
          proSubscribers: data.users.filter((u) => u.tier === 'pro' && !u.isAdmin).length,
          totalPaymentsUsd: data.payments.reduce((sum, p) => sum + Number(p.amountUsd || 0), 0),
          storageDriver: usersStore.isPostgres ? 'PostgreSQL' : 'Local JSON'
        };
        return sendJson(res, 200, { stats, users: data.users, payments: data.payments });
      }

      if (req.method === 'PATCH' && url.pathname.startsWith('/api/admin/users/')) {
        const currentUser = await requireAdmin(req, res);
        if (!currentUser) return;
        const targetId = url.pathname.slice('/api/admin/users/'.length);
        const body = await readJsonBody(req);
        try {
          const updated = await usersStore.adminUpdateUser(targetId, {
            role: body.role,
            tier: body.tier,
            resetQuota: Boolean(body.resetQuota)
          });
          return sendJson(res, 200, { ok: true, user: updated });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      if (req.method === 'DELETE' && url.pathname.startsWith('/api/admin/users/')) {
        const currentUser = await requireAdmin(req, res);
        if (!currentUser) return;
        const targetId = url.pathname.slice('/api/admin/users/'.length);
        try {
          const ok = await usersStore.adminDeleteUser(targetId, currentUser.id);
          return sendJson(res, 200, { ok });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      // Billing Routes
      if (req.method === 'POST' && url.pathname === '/api/billing/create-checkout') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Please sign in first.' });
        const body = await readJsonBody(req);
        const proto = req.headers['x-forwarded-proto'] || 'http';
        const origin = `${proto}://${req.headers.host || 'localhost:3000'}`;
        const checkout = await createCheckout({ user: currentUser, plan: body.plan, origin, env });
        return sendJson(res, 200, checkout);
      }

      if (req.method === 'POST' && url.pathname === '/api/billing/sandbox-complete') {
        if (env.STRIPE_SECRET_KEY) {
          return sendJson(res, 403, { error: 'Sandbox billing is disabled when Stripe is configured.' });
        }
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Please sign in first.' });
        const body = await readJsonBody(req);
        const updatedUser = await usersStore.activateSubscriptionPlan(currentUser.id, body.plan, {
          provider: 'sandbox'
        });
        return sendJson(res, 200, { ok: true, user: updatedUser });
      }

      if (req.method === 'POST' && url.pathname === '/api/billing/verify-stripe') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Please sign in first.' });
        const body = await readJsonBody(req);
        if (!body.sessionId) return sendJson(res, 400, { error: 'sessionId is required.' });
        const verified = await verifyStripeCheckoutSession(body.sessionId, env);
        if (verified.userId && verified.userId !== currentUser.id) {
          return sendJson(res, 403, { error: 'Checkout session belongs to another user.' });
        }
        const updatedUser = await usersStore.activateSubscriptionPlan(currentUser.id, verified.plan, {
          provider: 'stripe',
          stripeCustomerId: verified.stripeCustomerId,
          reference: verified.reference
        });
        return sendJson(res, 200, { ok: true, user: updatedUser });
      }

      if (req.method === 'POST' && url.pathname === '/api/billing/portal') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Please sign in first.' });
        if (!currentUser.stripeCustomerId || !env.STRIPE_SECRET_KEY) {
          return sendJson(res, 400, { error: 'Stripe customer portal requires an active Stripe subscription.' });
        }
        const proto = req.headers['x-forwarded-proto'] || 'http';
        const returnUrl = `${proto}://${req.headers.host || 'localhost:3000'}/`;
        const portalUrl = await createStripePortalSession({
          customerId: currentUser.stripeCustomerId,
          returnUrl,
          env
        });
        return sendJson(res, 200, { portalUrl });
      }

      if (req.method === 'POST' && url.pathname === '/api/billing/webhook') {
        const rawBody = await readRawBody(req);
        try {
          const event = verifyStripeWebhookEvent(
            rawBody,
            req.headers['stripe-signature'],
            env.STRIPE_WEBHOOK_SECRET
          );
          if (event.type === 'checkout.session.completed') {
            const session = event.data?.object || {};
            const userId = session.metadata?.userId;
            const plan = session.metadata?.plan === 'pro' ? 'pro' : 'basic';
            if (userId) {
              await usersStore.activateSubscriptionPlan(userId, plan, {
                provider: 'stripe-webhook',
                stripeCustomerId: typeof session.customer === 'string' ? session.customer : null,
                reference: session.id
              });
            }
          } else if (event.type === 'customer.subscription.deleted') {
            const sub = event.data?.object || {};
            if (typeof sub.customer === 'string') {
              await usersStore.downgradeToFreeByCustomerId(sub.customer);
            }
          }
          return sendJson(res, 200, { received: true });
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      // Saved Chat Threads
      if (req.method === 'GET' && url.pathname === '/api/chats') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Sign in required.' });
        const threads = await usersStore.listChatThreads(currentUser.id);
        return sendJson(res, 200, { threads });
      }

      if (req.method === 'GET' && url.pathname.startsWith('/api/chats/')) {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Sign in required.' });
        const threadId = url.pathname.slice('/api/chats/'.length);
        const thread = await usersStore.getChatThread(currentUser.id, threadId);
        if (!thread) return sendJson(res, 404, { error: 'Thread not found.' });
        return sendJson(res, 200, { thread });
      }

      if (req.method === 'DELETE' && url.pathname.startsWith('/api/chats/')) {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Sign in required.' });
        const threadId = url.pathname.slice('/api/chats/'.length);
        const deleted = await usersStore.deleteChatThread(currentUser.id, threadId);
        return sendJson(res, 200, { ok: deleted });
      }

      // Knowledge Base & Sync
      if (req.method === 'GET' && url.pathname === '/api/languages') {
        return sendJson(res, 200, { languages: SUPPORTED_LANGUAGES });
      }

      if (req.method === 'GET' && url.pathname === '/api/kb') {
        return sendJson(res, 200, kbCache);
      }

      if (req.method === 'POST' && url.pathname === '/api/sync') {
        if (!syncInProgress) {
          syncInProgress = syncAll()
            .then((freshKb) => {
              kbCache = freshKb;
              return freshKb;
            })
            .finally(() => {
              syncInProgress = null;
            });
        }
        const updated = await syncInProgress;
        return sendJson(res, 200, { ok: true, kb: updated });
      }

      // Standard Chat (with saved history & rich video cards)
      if (req.method === 'POST' && url.pathname === '/api/chat') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) {
          return sendJson(res, 401, {
            code: 'UNAUTHORIZED',
            error: 'Please sign in as Creator or User before chatting.'
          });
        }

        const gate = await usersStore.checkChatAllowed(currentUser.id);
        if (!gate.allowed) {
          return sendJson(res, gate.status, {
            code: gate.code,
            error: formatLimitErrorMessage(gate, currentUser),
            quota: gate.quota,
            pricing: PRICING_PLANS
          });
        }

        const body = await readJsonBody(req);
        const message = typeof body.message === 'string' ? body.message.trim() : '';
        if (!message) return sendJson(res, 400, { error: 'Message is required.' });

        const response = await generateChatResponse({
          kb: kbCache,
          message,
          preferredLanguage: typeof body.language === 'string' ? body.language : 'auto',
          history: Array.isArray(body.history) ? body.history : [],
          env
        });

        const updatedUser = await usersStore.recordChatUsage(currentUser.id);
        const thread = await usersStore.appendChatExchange(currentUser.id, body.threadId || null, {
          userText: message,
          assistantText: response.reply,
          meta: {
            mode: response.mode,
            languageName: response.nativeName || response.languageName,
            bcp47: response.bcp47,
            dir: response.dir,
            videos: response.videos,
            sources: response.sources
          }
        });

        return sendJson(res, 200, {
          ...response,
          threadId: thread.id,
          threadTitle: thread.title,
          quota: updatedUser?.quota || null
        });
      }

      // Streaming SSE Chat
      if (req.method === 'POST' && url.pathname === '/api/chat/stream') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) {
          return sendJson(res, 401, {
            code: 'UNAUTHORIZED',
            error: 'Please sign in as Creator or User before chatting.'
          });
        }

        const gate = await usersStore.checkChatAllowed(currentUser.id);
        if (!gate.allowed) {
          return sendJson(res, gate.status, {
            code: gate.code,
            error: formatLimitErrorMessage(gate, currentUser),
            quota: gate.quota,
            pricing: PRICING_PLANS
          });
        }

        const body = await readJsonBody(req);
        const message = typeof body.message === 'string' ? body.message.trim() : '';
        if (!message) return sendJson(res, 400, { error: 'Message is required.' });

        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive'
        });

        const sendEvent = (payload) => {
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        };

        try {
          const response = await streamChatResponse({
            kb: kbCache,
            message,
            preferredLanguage: typeof body.language === 'string' ? body.language : 'auto',
            history: Array.isArray(body.history) ? body.history : [],
            env,
            onDelta: (delta) => sendEvent({ type: 'delta', text: delta })
          });

          const updatedUser = await usersStore.recordChatUsage(currentUser.id);
          const thread = await usersStore.appendChatExchange(currentUser.id, body.threadId || null, {
            userText: message,
            assistantText: response.reply,
            meta: {
              mode: response.mode,
              languageName: response.nativeName || response.languageName,
              bcp47: response.bcp47,
              dir: response.dir,
              videos: response.videos,
              sources: response.sources
            }
          });

          sendEvent({
            type: 'done',
            ...response,
            threadId: thread.id,
            threadTitle: thread.title,
            quota: updatedUser?.quota || null
          });
        } catch (err) {
          sendEvent({ type: 'error', error: err.message || 'Streaming error' });
        }
        res.end();
        return;
      }

      // Neural Gemini TTS Audio Endpoint (WAV)
      if (req.method === 'POST' && url.pathname === '/api/tts') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Sign in required.' });
        const body = await readJsonBody(req);
        try {
          const wav = await synthesizeSpeechWav({ text: body.text, env });
          res.writeHead(200, {
            'Content-Type': 'audio/wav',
            'Content-Length': wav.length,
            'Cache-Control': 'no-store'
          });
          res.end(wav);
        } catch (err) {
          return sendJson(res, 502, { error: err.message });
        }
        return;
      }

      // Creator Studio: Title & Hook Analyzer
      if (req.method === 'POST' && url.pathname === '/api/creator/analyze-titles') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Sign in required.' });
        const body = await readJsonBody(req);
        const result = await generateCreatorTitleAnalysis({
          kb: kbCache,
          niche: body.niche,
          language: body.language || 'en',
          env
        });
        return sendJson(res, 200, result);
      }

      // Creator Studio: Multi-Language Video Localizer
      if (req.method === 'POST' && url.pathname === '/api/creator/localize') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Sign in required.' });
        const body = await readJsonBody(req);
        const result = await localizeCreatorContent({
          title: body.title,
          description: body.description,
          targetLanguages: body.targetLanguages,
          env
        });
        return sendJson(res, 200, result);
      }

      // Interactive Beast Trivia
      if (req.method === 'POST' && url.pathname === '/api/trivia/next') {
        const currentUser = await getAuthenticatedUser(req);
        if (!currentUser) return sendJson(res, 401, { error: 'Sign in required.' });
        const body = await readJsonBody(req);
        const question = await generateTriviaQuestion({
          kb: kbCache,
          language: body.language || 'en',
          env
        });
        return sendJson(res, 200, question);
      }

      if (req.method === 'GET') {
        return serveStatic(url.pathname, res);
      }

      sendJson(res, 404, { error: 'Route not found' });
    } catch (err) {
      console.error('Server error:', err);
      if (!res.headersSent) {
        sendJson(res, 500, { error: err.message || 'Internal server error' });
      } else {
        res.end();
      }
    }
  });

  server.on('close', () => {
    stopScheduler?.();
    usersStore.close().catch(() => {});
  });

  return server;
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  const port = Number(process.env.PORT || 3000);
  const server = createAppServer({ enableAutoSync: true });
  server.listen(port, () => {
    console.log(`Mr. Beast Bot running at http://localhost:${port}`);
  });
}
