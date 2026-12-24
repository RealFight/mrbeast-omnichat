import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';
import { ROOT_DIR } from '../config/env.js';

const { Pool } = pg;

export const USERS_DB_PATH = path.join(ROOT_DIR, 'data', 'users-db.json');

export const PRICING_PLANS = {
  CREATOR_FREE_PERMANENT_CHATS: 5,
  USER_WEEKLY_FREE_CHATS: 10,
  USER_WINDOW_DAYS: 7,
  BASIC_MONTHLY_PRICE_USD: 25,
  BASIC_DAILY_CHAT_LIMIT: 100,
  PRO_MONTHLY_PRICE_USD: 45
};

const ONE_WEEK_MS = PRICING_PLANS.USER_WINDOW_DAYS * 24 * 60 * 60 * 1000;

export function getTodayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function computeUsageAndNormalize(user, now = new Date()) {
  let dirty = false;
  const todayKey = getTodayKey(now);

  if (user.isAdmin || user.role === 'admin') {
    if (!user.isAdmin) {
      user.isAdmin = true;
      dirty = true;
    }
    if (user.tier !== 'pro') {
      user.tier = 'pro';
      dirty = true;
    }
    return {
      dirty,
      quota: {
        tier: 'pro',
        planLabel: 'Admin (Unlimited)',
        used: Number(user.dailyChats?.[todayKey] || 0),
        limit: 'unlimited',
        remaining: 'unlimited',
        limitType: 'unlimited',
        resetAt: null,
        limitReached: false
      }
    };
  }

  const activePaidTier =
    (user.tier === 'basic' || user.tier === 'pro') &&
    (!user.subscriptionExpiresAt || new Date(user.subscriptionExpiresAt) > now)
      ? user.tier
      : 'free';

  if (user.tier && user.tier !== 'free' && activePaidTier === 'free') {
    user.tier = 'free';
    dirty = true;
  }
  if (!user.tier) {
    user.tier = 'free';
    dirty = true;
  }

  if (user.role === 'user') {
    const startedAt = user.weeklyWindowStartedAt ? new Date(user.weeklyWindowStartedAt) : null;
    if (!startedAt || now.getTime() - startedAt.getTime() >= ONE_WEEK_MS) {
      user.weeklyWindowStartedAt = now.toISOString();
      user.weeklyChatsUsed = 0;
      dirty = true;
    }
  }

  let quota;

  if (activePaidTier === 'pro') {
    quota = {
      tier: 'pro',
      planLabel: 'Pro ($45/mo)',
      used: Number(user.dailyChats?.[todayKey] || 0),
      limit: 'unlimited',
      remaining: 'unlimited',
      limitType: 'unlimited',
      resetAt: null,
      limitReached: false
    };
  } else if (activePaidTier === 'basic') {
    const usedToday = Number(user.dailyChats?.[todayKey] || 0);
    const limit = PRICING_PLANS.BASIC_DAILY_CHAT_LIMIT;
    quota = {
      tier: 'basic',
      planLabel: 'Basic ($25/mo)',
      used: usedToday,
      limit,
      remaining: Math.max(0, limit - usedToday),
      limitType: 'daily',
      resetAt: null,
      limitReached: usedToday >= limit
    };
  } else if (user.role === 'creator') {
    const used = Number(user.permanentChatsUsed || 0);
    const limit = PRICING_PLANS.CREATOR_FREE_PERMANENT_CHATS;
    quota = {
      tier: 'free',
      planLabel: 'Free Creator (5 permanent)',
      used,
      limit,
      remaining: Math.max(0, limit - used),
      limitType: 'permanent',
      resetAt: null,
      limitReached: used >= limit
    };
  } else {
    const used = Number(user.weeklyChatsUsed || 0);
    const limit = PRICING_PLANS.USER_WEEKLY_FREE_CHATS;
    const windowStart = new Date(user.weeklyWindowStartedAt || now);
    const resetAt = new Date(windowStart.getTime() + ONE_WEEK_MS).toISOString();
    quota = {
      tier: 'free',
      planLabel: 'Free User (10 / week)',
      used,
      limit,
      remaining: Math.max(0, limit - used),
      limitType: 'weekly',
      resetAt,
      limitReached: used >= limit
    };
  }

  return { dirty, quota };
}

function formatSanitizedUser(user, quota) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isAdmin: Boolean(user.isAdmin || user.role === 'admin'),
    tier: quota.tier,
    authProvider: [...new Set(String(user.authProvider || 'password').split('+').map((p) => p.trim()).filter(Boolean))].join('+') || 'password',
    picture: user.picture || null,
    stripeCustomerId: user.stripeCustomerId || null,
    subscriptionExpiresAt: user.subscriptionExpiresAt || null,
    createdAt: user.createdAt,
    quota
  };
}

/**
 * Dual-driver persistent store:
 * - Uses PostgreSQL when databaseUrl (DATABASE_URL) is configured (ideal for Render Postgres / Neon / Supabase).
 * - Falls back cleanly to local JSON storage (data/users-db.json) when DATABASE_URL is absent.
 */
export function createUsersStore(
  dbPath = USERS_DB_PATH,
  sessionSecretOverride = null,
  databaseUrl = process.env.DATABASE_URL || '',
  {
    adminEmail = process.env.ADMIN_EMAIL || process.env.OWNER_EMAIL || '',
    adminPassword = process.env.ADMIN_PASSWORD || ''
  } = {}
) {
  const normalizedAdminEmail = String(adminEmail || '').trim().toLowerCase();
  const usePostgres = Boolean(databaseUrl);
  let pool = null;
  let pgSecret = null;
  let initPromise = null;

  const jsonState = !usePostgres ? loadJsonFromDisk() : null;

  function loadJsonFromDisk() {
    if (fs.existsSync(dbPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        return {
          sessionSecret: parsed.sessionSecret || crypto.randomBytes(32).toString('hex'),
          users: Array.isArray(parsed.users) ? parsed.users : [],
          payments: Array.isArray(parsed.payments) ? parsed.payments : [],
          threads: Array.isArray(parsed.threads) ? parsed.threads : []
        };
      } catch {
        // Fall through
      }
    }
    return {
      sessionSecret: crypto.randomBytes(32).toString('hex'),
      users: [],
      payments: [],
      threads: []
    };
  }

  function saveJsonToDisk() {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.writeFileSync(dbPath, JSON.stringify(jsonState, null, 2), 'utf8');
  }

  async function ensureSeededAdmin() {
    if (!normalizedAdminEmail) return;
    let admin = !usePostgres
      ? jsonState.users.find((u) => u.email === normalizedAdminEmail) || null
      : rowToUser((await pool.query('SELECT * FROM users WHERE email = $1 LIMIT 1', [normalizedAdminEmail])).rows[0]);

    if (!admin) {
      admin = {
        id: crypto.randomUUID(),
        email: normalizedAdminEmail,
        name: 'Site Admin',
        role: 'admin',
        isAdmin: true,
        tier: 'pro',
        authProvider: adminPassword ? 'password' : 'google',
        googleSub: null,
        picture: null,
        passwordHash: adminPassword ? hashPassword(adminPassword) : null,
        stripeCustomerId: null,
        subscriptionExpiresAt: null,
        permanentChatsUsed: 0,
        weeklyChatsUsed: 0,
        weeklyWindowStartedAt: new Date().toISOString(),
        dailyChats: {},
        createdAt: new Date().toISOString()
      };
      await insertNewUser(admin);
      return;
    }

    let changed = false;
    if (!admin.isAdmin || admin.role !== 'admin' || admin.tier !== 'pro') {
      admin.isAdmin = true;
      admin.role = 'admin';
      admin.tier = 'pro';
      admin.subscriptionExpiresAt = null;
      changed = true;
    }
    if (adminPassword && !admin.passwordHash) {
      admin.passwordHash = hashPassword(adminPassword);
      changed = true;
    }
    if (changed) {
      await persistUserChanges(admin);
    }
  }

  async function init() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
      if (usePostgres) {
        const needsSsl = !databaseUrl.includes('localhost') && !databaseUrl.includes('127.0.0.1');
        pool = new Pool({
          connectionString: databaseUrl,
          ssl: needsSsl ? { rejectUnauthorized: false } : false
        });

        await pool.query(`
          CREATE TABLE IF NOT EXISTS app_meta (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
          );
          CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user',
            is_admin BOOLEAN NOT NULL DEFAULT FALSE,
            tier TEXT NOT NULL DEFAULT 'free',
            auth_provider TEXT NOT NULL DEFAULT 'password',
            google_sub TEXT,
            picture TEXT,
            password_hash TEXT,
            stripe_customer_id TEXT,
            subscription_expires_at TIMESTAMPTZ,
            permanent_chats_used INTEGER NOT NULL DEFAULT 0,
            weekly_chats_used INTEGER NOT NULL DEFAULT 0,
            weekly_window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            daily_chats JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;
          CREATE TABLE IF NOT EXISTS payments (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            plan TEXT NOT NULL,
            amount_usd NUMERIC NOT NULL,
            provider TEXT NOT NULL,
            reference TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS chat_threads (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS chat_messages (
            id TEXT PRIMARY KEY,
            thread_id TEXT NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            meta JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
        `);

        const secRes = await pool.query("SELECT value FROM app_meta WHERE key = 'session_secret'");
        if (secRes.rows[0]?.value) {
          pgSecret = secRes.rows[0].value;
        } else {
          pgSecret = crypto.randomBytes(32).toString('hex');
          await pool.query(
            "INSERT INTO app_meta (key, value) VALUES ('session_secret', $1) ON CONFLICT (key) DO NOTHING",
            [pgSecret]
          );
        }
      }

      await ensureSeededAdmin();
    })();
    return initPromise;
  }

  function rowToUser(row) {
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
      isAdmin: Boolean(row.is_admin || row.role === 'admin'),
      tier: row.tier,
      authProvider: row.auth_provider,
      googleSub: row.google_sub,
      picture: row.picture,
      passwordHash: row.password_hash,
      stripeCustomerId: row.stripe_customer_id,
      subscriptionExpiresAt: row.subscription_expires_at ? new Date(row.subscription_expires_at).toISOString() : null,
      permanentChatsUsed: Number(row.permanent_chats_used || 0),
      weeklyChatsUsed: Number(row.weekly_chats_used || 0),
      weeklyWindowStartedAt: row.weekly_window_started_at ? new Date(row.weekly_window_started_at).toISOString() : new Date().toISOString(),
      dailyChats: row.daily_chats || {},
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString()
    };
  }

  function getSecret() {
    return (
      sessionSecretOverride ||
      process.env.SESSION_SECRET ||
      (usePostgres ? pgSecret : jsonState.sessionSecret)
    );
  }

  function signSessionToken(userId) {
    const payload = Buffer.from(
      JSON.stringify({ uid: userId, iat: Date.now() }),
      'utf8'
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifySessionToken(token) {
    if (!token || !token.includes('.')) return null;
    const [payload, sig] = token.split('.');
    const secret = getSecret();
    if (!secret) return null;
    const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      return parsed.uid || null;
    } catch {
      return null;
    }
  }

  async function persistUserChanges(user) {
    if (!usePostgres) {
      saveJsonToDisk();
      return;
    }
    await pool.query(
      `UPDATE users SET
        name=$2, role=$3, is_admin=$4, tier=$5, auth_provider=$6, google_sub=$7, picture=$8,
        password_hash=$9, stripe_customer_id=$10, subscription_expires_at=$11, permanent_chats_used=$12,
        weekly_chats_used=$13, weekly_window_started_at=$14, daily_chats=$15
       WHERE id=$1`,
      [
        user.id,
        user.name,
        user.role,
        Boolean(user.isAdmin || user.role === 'admin'),
        user.tier,
        user.authProvider || 'password',
        user.googleSub || null,
        user.picture || null,
        user.passwordHash || null,
        user.stripeCustomerId || null,
        user.subscriptionExpiresAt || null,
        user.permanentChatsUsed || 0,
        user.weeklyChatsUsed || 0,
        user.weeklyWindowStartedAt,
        JSON.stringify(user.dailyChats || {})
      ]
    );
  }

  async function findByEmail(email) {
    await init();
    const normalized = String(email || '').trim().toLowerCase();
    if (!usePostgres) {
      return jsonState.users.find((u) => u.email === normalized) || null;
    }
    const res = await pool.query('SELECT * FROM users WHERE email = $1 LIMIT 1', [normalized]);
    return rowToUser(res.rows[0]);
  }

  async function findById(id) {
    await init();
    if (!usePostgres) {
      return jsonState.users.find((u) => u.id === id) || null;
    }
    const res = await pool.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
    return rowToUser(res.rows[0]);
  }

  async function findByStripeCustomerId(customerId) {
    await init();
    if (!customerId) return null;
    if (!usePostgres) {
      return jsonState.users.find((u) => u.stripeCustomerId === customerId) || null;
    }
    const res = await pool.query('SELECT * FROM users WHERE stripe_customer_id = $1 LIMIT 1', [customerId]);
    return rowToUser(res.rows[0]);
  }

  async function sanitizeUser(user, now = new Date()) {
    if (!user) return null;
    const { dirty, quota } = computeUsageAndNormalize(user, now);
    if (dirty) await persistUserChanges(user);
    return formatSanitizedUser(user, quota);
  }

  async function insertNewUser(user) {
    if (!usePostgres) {
      jsonState.users.push(user);
      saveJsonToDisk();
      return;
    }
    await pool.query(
      `INSERT INTO users (
        id, email, name, role, is_admin, tier, auth_provider, google_sub, picture, password_hash,
        stripe_customer_id, subscription_expires_at, permanent_chats_used, weekly_chats_used,
        weekly_window_started_at, daily_chats, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        user.id,
        user.email,
        user.name,
        user.role,
        Boolean(user.isAdmin || user.role === 'admin'),
        user.tier,
        user.authProvider || 'password',
        user.googleSub || null,
        user.picture || null,
        user.passwordHash || null,
        user.stripeCustomerId || null,
        user.subscriptionExpiresAt || null,
        user.permanentChatsUsed || 0,
        user.weeklyChatsUsed || 0,
        user.weeklyWindowStartedAt,
        JSON.stringify(user.dailyChats || {}),
        user.createdAt
      ]
    );
  }

  async function registerOrSignIn({ email, password, name = '', role = 'user', mode = 'register', now = new Date() }) {
    await init();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (!password || String(password).length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const cleanRole = role === 'creator' ? 'creator' : 'user';
    const existing = await findByEmail(normalizedEmail);

    if (mode === 'login') {
      if (!existing || !verifyPassword(password, existing.passwordHash)) {
        throw new Error('Invalid email or password.');
      }
      if (!existing.isAdmin && existing.role !== 'admin' && cleanRole !== existing.role) {
        existing.role = cleanRole;
        await persistUserChanges(existing);
      }
      return { user: existing, token: signSessionToken(existing.id) };
    }

    if (normalizedAdminEmail && normalizedEmail === normalizedAdminEmail) {
      throw new Error('This Admin email is reserved. Please use Sign In or Continue with Google.');
    }

    if (existing) {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }

    const user = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      name: String(name || normalizedEmail.split('@')[0]).trim(),
      role: cleanRole,
      isAdmin: false,
      tier: 'free',
      authProvider: 'password',
      passwordHash: hashPassword(password),
      subscriptionExpiresAt: null,
      permanentChatsUsed: 0,
      weeklyChatsUsed: 0,
      weeklyWindowStartedAt: now.toISOString(),
      dailyChats: {},
      createdAt: now.toISOString()
    };

    await insertNewUser(user);
    return { user, token: signSessionToken(user.id) };
  }

  async function signInWithGoogle({ email, name = '', googleSub, picture = null, role = 'user', now = new Date() }) {
    await init();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      throw new Error('Google account did not return an email address.');
    }
    const isAdminEmail = Boolean(normalizedAdminEmail && normalizedEmail === normalizedAdminEmail);
    const cleanRole = isAdminEmail ? 'admin' : role === 'creator' ? 'creator' : 'user';
    let user = await findByEmail(normalizedEmail);

    if (user) {
      user.googleSub = googleSub || user.googleSub;
      user.picture = picture || user.picture || null;
      const providers = new Set(
        String(user.authProvider || '')
          .split('+')
          .map((p) => p.trim())
          .filter(Boolean)
      );
      if (user.passwordHash) providers.add('password');
      providers.add('google');
      user.authProvider = [...providers].join('+');
      if (isAdminEmail || user.isAdmin || user.role === 'admin') {
        user.isAdmin = true;
        user.role = 'admin';
        user.tier = 'pro';
      } else if (cleanRole !== user.role) {
        user.role = cleanRole;
      }
      await persistUserChanges(user);
      return { user, token: signSessionToken(user.id) };
    }

    user = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      name: String(name || normalizedEmail.split('@')[0]).trim(),
      role: cleanRole,
      isAdmin: isAdminEmail,
      tier: isAdminEmail ? 'pro' : 'free',
      authProvider: 'google',
      googleSub,
      picture,
      passwordHash: null,
      subscriptionExpiresAt: null,
      permanentChatsUsed: 0,
      weeklyChatsUsed: 0,
      weeklyWindowStartedAt: now.toISOString(),
      dailyChats: {},
      createdAt: now.toISOString()
    };

    await insertNewUser(user);
    return { user, token: signSessionToken(user.id) };
  }

  async function checkChatAllowed(userId, now = new Date()) {
    const user = await findById(userId);
    if (!user) return { allowed: false, code: 'UNAUTHORIZED', status: 401 };

    const { dirty, quota } = computeUsageAndNormalize(user, now);
    if (dirty) await persistUserChanges(user);

    if (quota.limitReached) {
      return {
        allowed: false,
        code: quota.tier === 'free' ? 'FREE_LIMIT_REACHED' : 'BASIC_LIMIT_REACHED',
        status: 402,
        quota
      };
    }

    return { allowed: true, user, quota };
  }

  async function recordChatUsage(userId, now = new Date()) {
    const user = await findById(userId);
    if (!user) return null;
    const { quota } = computeUsageAndNormalize(user, now);
    const todayKey = getTodayKey(now);

    if (!user.dailyChats) user.dailyChats = {};
    user.dailyChats[todayKey] = Number(user.dailyChats[todayKey] || 0) + 1;

    if (quota.tier === 'free') {
      if (user.role === 'creator') {
        user.permanentChatsUsed = Number(user.permanentChatsUsed || 0) + 1;
      } else {
        user.weeklyChatsUsed = Number(user.weeklyChatsUsed || 0) + 1;
      }
    }

    await persistUserChanges(user);
    return sanitizeUser(user, now);
  }

  async function activateSubscriptionPlan(userId, plan = 'basic', paymentMeta = {}, now = new Date()) {
    const user = await findById(userId);
    if (!user) throw new Error('User not found.');
    const cleanPlan = plan === 'pro' ? 'pro' : 'basic';

    user.tier = cleanPlan;
    if (paymentMeta.stripeCustomerId) {
      user.stripeCustomerId = paymentMeta.stripeCustomerId;
    }
    const expires = new Date(now);
    expires.setDate(expires.getDate() + 30);
    user.subscriptionExpiresAt = expires.toISOString();

    const amountUsd =
      cleanPlan === 'pro'
        ? PRICING_PLANS.PRO_MONTHLY_PRICE_USD
        : PRICING_PLANS.BASIC_MONTHLY_PRICE_USD;

    await persistUserChanges(user);

    const paymentId = crypto.randomUUID();
    if (!usePostgres) {
      jsonState.payments.push({
        id: paymentId,
        userId: user.id,
        plan: cleanPlan,
        amountUsd,
        provider: paymentMeta.provider || 'sandbox',
        reference: paymentMeta.reference || null,
        createdAt: now.toISOString()
      });
      saveJsonToDisk();
    } else {
      await pool.query(
        'INSERT INTO payments (id, user_id, plan, amount_usd, provider, reference, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)',
        [paymentId, user.id, cleanPlan, amountUsd, paymentMeta.provider || 'sandbox', paymentMeta.reference || null, now.toISOString()]
      );
    }

    return sanitizeUser(user, now);
  }

  async function downgradeToFreeByCustomerId(customerId) {
    const user = await findByStripeCustomerId(customerId);
    if (!user) return null;
    user.tier = 'free';
    user.subscriptionExpiresAt = null;
    await persistUserChanges(user);
    return sanitizeUser(user);
  }

  // Persistent Saved Conversation History
  async function listChatThreads(userId) {
    await init();
    if (!usePostgres) {
      return jsonState.threads
        .filter((t) => t.userId === userId)
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
        .map((t) => ({
          id: t.id,
          title: t.title,
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
          messageCount: t.messages?.length || 0
        }));
    }
    const res = await pool.query(
      `SELECT t.id, t.title, t.created_at, t.updated_at, COUNT(m.id)::int AS message_count
       FROM chat_threads t
       LEFT JOIN chat_messages m ON m.thread_id = t.id
       WHERE t.user_id = $1
       GROUP BY t.id
       ORDER BY t.updated_at DESC
       LIMIT 30`,
      [userId]
    );
    return res.rows.map((r) => ({
      id: r.id,
      title: r.title,
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
      messageCount: r.message_count
    }));
  }

  async function getChatThread(userId, threadId) {
    await init();
    if (!usePostgres) {
      return jsonState.threads.find((t) => t.id === threadId && t.userId === userId) || null;
    }
    const tRes = await pool.query('SELECT * FROM chat_threads WHERE id=$1 AND user_id=$2 LIMIT 1', [threadId, userId]);
    const t = tRes.rows[0];
    if (!t) return null;
    const mRes = await pool.query('SELECT * FROM chat_messages WHERE thread_id=$1 ORDER BY created_at ASC', [threadId]);
    return {
      id: t.id,
      userId: t.user_id,
      title: t.title,
      createdAt: new Date(t.created_at).toISOString(),
      updatedAt: new Date(t.updated_at).toISOString(),
      messages: mRes.rows.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        meta: m.meta || {},
        createdAt: new Date(m.created_at).toISOString()
      }))
    };
  }

  async function appendChatExchange(userId, threadId, { userText, assistantText, meta = {} }, now = new Date()) {
    await init();
    const cleanTitle = userText.replace(/\s+/g, ' ').trim().slice(0, 56) || 'New Chat';
    const ts = now.toISOString();

    if (!usePostgres) {
      let thread = threadId ? jsonState.threads.find((t) => t.id === threadId && t.userId === userId) : null;
      if (!thread) {
        thread = { id: crypto.randomUUID(), userId, title: cleanTitle, createdAt: ts, updatedAt: ts, messages: [] };
        jsonState.threads.push(thread);
      }
      thread.updatedAt = ts;
      thread.messages.push({ id: crypto.randomUUID(), role: 'user', content: userText, meta: {}, createdAt: ts });
      thread.messages.push({ id: crypto.randomUUID(), role: 'assistant', content: assistantText, meta, createdAt: ts });
      saveJsonToDisk();
      return thread;
    }

    let resolvedId = threadId;
    if (resolvedId) {
      const check = await pool.query('SELECT id FROM chat_threads WHERE id=$1 AND user_id=$2', [resolvedId, userId]);
      if (!check.rows[0]) resolvedId = null;
    }
    if (!resolvedId) {
      resolvedId = crypto.randomUUID();
      await pool.query(
        'INSERT INTO chat_threads (id, user_id, title, created_at, updated_at) VALUES ($1,$2,$3,$4,$4)',
        [resolvedId, userId, cleanTitle, ts]
      );
    } else {
      await pool.query('UPDATE chat_threads SET updated_at=$2 WHERE id=$1', [resolvedId, ts]);
    }

    await pool.query(
      'INSERT INTO chat_messages (id, thread_id, role, content, meta, created_at) VALUES ($1,$2,$3,$4,$5,$6)',
      [crypto.randomUUID(), resolvedId, 'user', userText, JSON.stringify({}), ts]
    );
    await pool.query(
      'INSERT INTO chat_messages (id, thread_id, role, content, meta, created_at) VALUES ($1,$2,$3,$4,$5,$6)',
      [crypto.randomUUID(), resolvedId, 'assistant', assistantText, JSON.stringify(meta), ts]
    );
    return getChatThread(userId, resolvedId);
  }

  async function deleteChatThread(userId, threadId) {
    await init();
    if (!usePostgres) {
      const idx = jsonState.threads.findIndex((t) => t.id === threadId && t.userId === userId);
      if (idx === -1) return false;
      jsonState.threads.splice(idx, 1);
      saveJsonToDisk();
      return true;
    }
    const res = await pool.query('DELETE FROM chat_threads WHERE id=$1 AND user_id=$2', [threadId, userId]);
    return res.rowCount > 0;
  }

  async function listAllUsersAndPayments() {
    await init();
    const rawUsers = !usePostgres
      ? jsonState.users
      : (await pool.query('SELECT * FROM users ORDER BY created_at DESC')).rows.map(rowToUser);
    const users = await Promise.all(rawUsers.map((u) => sanitizeUser(u)));
    const payments = !usePostgres
      ? [...jsonState.payments].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 50)
      : (await pool.query('SELECT * FROM payments ORDER BY created_at DESC LIMIT 50')).rows.map((p) => ({
          id: p.id,
          userId: p.user_id,
          plan: p.plan,
          amountUsd: Number(p.amount_usd),
          provider: p.provider,
          reference: p.reference,
          createdAt: new Date(p.created_at).toISOString()
        }));

    return { users, payments };
  }

  async function adminUpdateUser(targetUserId, { role, tier, resetQuota = false } = {}, now = new Date()) {
    const user = await findById(targetUserId);
    if (!user) throw new Error('User not found.');

    if (role && ['user', 'creator', 'admin'].includes(role)) {
      user.role = role;
      user.isAdmin = role === 'admin';
      if (user.isAdmin) user.tier = 'pro';
    }
    if (tier && ['free', 'basic', 'pro'].includes(tier) && !user.isAdmin) {
      user.tier = tier;
      if (tier === 'free') {
        user.subscriptionExpiresAt = null;
      } else {
        const exp = new Date(now);
        exp.setDate(exp.getDate() + 30);
        user.subscriptionExpiresAt = exp.toISOString();
      }
    }
    if (resetQuota) {
      user.permanentChatsUsed = 0;
      user.weeklyChatsUsed = 0;
      user.weeklyWindowStartedAt = now.toISOString();
      user.dailyChats = {};
    }

    await persistUserChanges(user);
    return sanitizeUser(user, now);
  }

  async function adminDeleteUser(targetUserId, actingAdminId) {
    await init();
    if (targetUserId === actingAdminId) {
      throw new Error('You cannot delete your own active Admin account.');
    }
    if (!usePostgres) {
      const idx = jsonState.users.findIndex((u) => u.id === targetUserId);
      if (idx === -1) return false;
      jsonState.users.splice(idx, 1);
      jsonState.threads = jsonState.threads.filter((t) => t.userId !== targetUserId);
      saveJsonToDisk();
      return true;
    }
    const res = await pool.query('DELETE FROM users WHERE id = $1', [targetUserId]);
    return res.rowCount > 0;
  }

  async function changePassword(userId, { currentPassword = '', newPassword }) {
    const user = await findById(userId);
    if (!user) throw new Error('User not found.');
    if (!newPassword || String(newPassword).length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }
    if (user.passwordHash && !verifyPassword(currentPassword, user.passwordHash)) {
      throw new Error('Current password is incorrect.');
    }
    user.passwordHash = hashPassword(newPassword);
    const providers = new Set(
      String(user.authProvider || '')
        .split('+')
        .map((p) => p.trim())
        .filter(Boolean)
    );
    providers.add('password');
    user.authProvider = [...providers].join('+');
    await persistUserChanges(user);
    return sanitizeUser(user);
  }

  async function close() {
    if (pool) await pool.end();
  }

  return {
    init,
    close,
    isPostgres: usePostgres,
    findById,
    findByEmail,
    verifySessionToken,
    sanitizeUser,
    registerOrSignIn,
    signInWithGoogle,
    checkChatAllowed,
    recordChatUsage,
    activateSubscriptionPlan,
    downgradeToFreeByCustomerId,
    listChatThreads,
    getChatThread,
    appendChatExchange,
    deleteChatThread,
    listAllUsersAndPayments,
    adminUpdateUser,
    adminDeleteUser,
    changePassword
  };
}
