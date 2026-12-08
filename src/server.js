import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadEnv, ROOT_DIR } from './config/env.js';
import { loadKnowledgeBase, syncAll } from './collector/index.js';
import { SUPPORTED_LANGUAGES } from './nlp/language.js';
import { generateChatResponse } from './nlp/chatbot.js';
import { createUsersStore, PRICING_PLANS, USERS_DB_PATH } from './store/usersStore.js';
import { createCheckout, verifyStripeCheckoutSession } from './billing/payments.js';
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

async function readJsonBody(req, maxBytes = 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new Error('Request body too large');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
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

/**
 * Creates the HTTP server instance (exported for testing).
 */
export function createAppServer({
  env = process.env,
  usersDbPath = USERS_DB_PATH,
  verifyGoogleToken = verifyGoogleIdToken
} = {}) {
  let kbCache = loadKnowledgeBase();
  let syncInProgress = null;
  const usersStore = createUsersStore(usersDbPath, env.SESSION_SECRET || null);

  function getAuthenticatedUser(req) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    const userId = usersStore.verifySessionToken(token);
    if (!userId) return null;
    return usersStore.findById(userId);
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

    try {
      if (req.method === 'GET' && url.pathname === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          appName: 'Mr. Beast Bot',
          lastSyncedAt: kbCache.lastSyncedAt,
          capabilities: {
            geminiAi: Boolean(env.GEMINI_API_KEY),
            openAi: Boolean(env.OPENAI_API_KEY),
            youtubeApiV3: Boolean(env.YOUTUBE_API_KEY),
            xApiV2: Boolean(env.X_BEARER_TOKEN),
            metaGraphApi: Boolean(env.META_ACCESS_TOKEN),
            stripeBilling: Boolean(env.STRIPE_SECRET_KEY),
            googleSignIn: Boolean(env.GOOGLE_CLIENT_ID)
          }
        });
      }

      if (req.method === 'GET' && url.pathname === '/api/auth/me') {
        const currentUser = getAuthenticatedUser(req);
        return sendJson(res, 200, {
          user: usersStore.sanitizeUser(currentUser),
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
          const { user, token } = usersStore.registerOrSignIn({
            email: body.email,
            password: body.password,
            name: body.name,
            role: body.role,
            mode: 'register'
          });
          return sendJson(
            res,
            201,
            { user: usersStore.sanitizeUser(user) },
            { 'Set-Cookie': buildSessionCookie(token) }
          );
        } catch (err) {
          return sendJson(res, 400, { error: err.message });
        }
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/login') {
        const body = await readJsonBody(req);
        try {
          const { user, token } = usersStore.registerOrSignIn({
            email: body.email,
            password: body.password,
            role: body.role,
            mode: 'login'
          });
          return sendJson(
            res,
            200,
            { user: usersStore.sanitizeUser(user) },
            { 'Set-Cookie': buildSessionCookie(token) }
          );
        } catch (err) {
          return sendJson(res, 401, { error: err.message });
        }
      }

      if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
        return sendJson(
          res,
          200,
          { ok: true },
          { 'Set-Cookie': buildSessionCookie('', 0) }
        );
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
          const { user, token } = usersStore.signInWithGoogle({
            email: profile.email,
            name: profile.name,
            googleSub: profile.sub,
            picture: profile.picture,
            role: body.role
          });
          return sendJson(
            res,
            200,
            { user: usersStore.sanitizeUser(user) },
            { 'Set-Cookie': buildSessionCookie(token) }
          );
        } catch (err) {
          return sendJson(res, 401, { error: err.message });
        }
      }

      if (req.method === 'POST' && url.pathname === '/api/billing/create-checkout') {
        const currentUser = getAuthenticatedUser(req);
        if (!currentUser) {
          return sendJson(res, 401, { error: 'Please sign in first.' });
        }
        const body = await readJsonBody(req);
        const proto = req.headers['x-forwarded-proto'] || 'http';
        const origin = `${proto}://${req.headers.host || 'localhost:3000'}`;
        const checkout = await createCheckout({
          user: currentUser,
          plan: body.plan,
          origin,
          env
        });
        return sendJson(res, 200, checkout);
      }

      if (req.method === 'POST' && url.pathname === '/api/billing/sandbox-complete') {
        if (env.STRIPE_SECRET_KEY) {
          return sendJson(res, 403, { error: 'Sandbox billing is disabled when Stripe is configured.' });
        }
        const currentUser = getAuthenticatedUser(req);
        if (!currentUser) {
          return sendJson(res, 401, { error: 'Please sign in first.' });
        }
        const body = await readJsonBody(req);
        const updatedUser = usersStore.activateSubscriptionPlan(currentUser.id, body.plan, {
          provider: 'sandbox'
        });
        return sendJson(res, 200, { ok: true, user: updatedUser });
      }

      if (req.method === 'POST' && url.pathname === '/api/billing/verify-stripe') {
        const currentUser = getAuthenticatedUser(req);
        if (!currentUser) {
          return sendJson(res, 401, { error: 'Please sign in first.' });
        }
        const body = await readJsonBody(req);
        if (!body.sessionId) {
          return sendJson(res, 400, { error: 'sessionId is required.' });
        }
        const verified = await verifyStripeCheckoutSession(body.sessionId, env);
        if (verified.userId && verified.userId !== currentUser.id) {
          return sendJson(res, 403, { error: 'Checkout session belongs to another user.' });
        }
        const updatedUser = usersStore.activateSubscriptionPlan(currentUser.id, verified.plan, {
          provider: 'stripe',
          reference: verified.reference
        });
        return sendJson(res, 200, { ok: true, user: updatedUser });
      }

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

      if (req.method === 'POST' && url.pathname === '/api/chat') {
        const currentUser = getAuthenticatedUser(req);
        if (!currentUser) {
          return sendJson(res, 401, {
            code: 'UNAUTHORIZED',
            error: 'Please sign in as User or Creator before chatting.'
          });
        }

        const gate = usersStore.checkChatAllowed(currentUser.id);
        if (!gate.allowed) {
          let message;
          if (gate.code === 'BASIC_LIMIT_REACHED') {
            message = `Basic Tier daily limit (${gate.quota.limit} chats/day) reached. Upgrade to Pro ($${PRICING_PLANS.PRO_MONTHLY_PRICE_USD}/month) for unlimited chats.`;
          } else if (currentUser.role === 'creator') {
            message = `You used all ${PRICING_PLANS.CREATOR_FREE_PERMANENT_CHATS} permanent free Creator chats. Upgrade to Basic ($${PRICING_PLANS.BASIC_MONTHLY_PRICE_USD}/mo) or Pro ($${PRICING_PLANS.PRO_MONTHLY_PRICE_USD}/mo) to continue.`;
          } else {
            const resetDate = gate.quota.resetAt ? gate.quota.resetAt.slice(0, 10) : 'next week';
            message = `You used all ${PRICING_PLANS.USER_WEEKLY_FREE_CHATS} temporary free chats for this 1-week window (resets ${resetDate}). Upgrade to Basic ($${PRICING_PLANS.BASIC_MONTHLY_PRICE_USD}/mo) or Pro ($${PRICING_PLANS.PRO_MONTHLY_PRICE_USD}/mo) to continue now.`;
          }

          return sendJson(res, gate.status, {
            code: gate.code,
            error: message,
            quota: gate.quota,
            pricing: PRICING_PLANS
          });
        }

        const body = await readJsonBody(req);
        const message = typeof body.message === 'string' ? body.message.trim() : '';
        if (!message) {
          return sendJson(res, 400, { error: 'Message is required.' });
        }

        const response = await generateChatResponse({
          kb: kbCache,
          message,
          preferredLanguage: typeof body.language === 'string' ? body.language : 'auto',
          history: Array.isArray(body.history) ? body.history : [],
          env
        });

        const updatedUser = usersStore.recordChatUsage(currentUser.id);
        return sendJson(res, 200, {
          ...response,
          quota: updatedUser?.quota || null
        });
      }

      if (req.method === 'GET') {
        return serveStatic(url.pathname, res);
      }

      sendJson(res, 404, { error: 'Route not found' });
    } catch (err) {
      console.error('Server error:', err);
      sendJson(res, 500, { error: err.message || 'Internal server error' });
    }
  });
}

const isMainModule =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMainModule) {
  const port = Number(process.env.PORT || 3000);
  const server = createAppServer();
  server.listen(port, () => {
    console.log(`Mr. Beast Bot running at http://localhost:${port}`);
  });
}
