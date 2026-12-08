import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT_DIR } from '../config/env.js';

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

export function createUsersStore(dbPath = USERS_DB_PATH, sessionSecretOverride = null) {
  const state = loadFromDisk();

  function loadFromDisk() {
    if (fs.existsSync(dbPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
        return {
          sessionSecret: parsed.sessionSecret || crypto.randomBytes(32).toString('hex'),
          users: Array.isArray(parsed.users) ? parsed.users : [],
          payments: Array.isArray(parsed.payments) ? parsed.payments : []
        };
      } catch {
        // Fall through
      }
    }
    return {
      sessionSecret: crypto.randomBytes(32).toString('hex'),
      users: [],
      payments: []
    };
  }

  function saveToDisk() {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    fs.writeFileSync(dbPath, JSON.stringify(state, null, 2), 'utf8');
  }

  function getSecret() {
    return sessionSecretOverride || process.env.SESSION_SECRET || state.sessionSecret;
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
    const expectedSig = crypto
      .createHmac('sha256', getSecret())
      .update(payload)
      .digest('base64url');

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

  function findByEmail(email) {
    const normalized = String(email || '').trim().toLowerCase();
    return state.users.find((u) => u.email === normalized) || null;
  }

  function findById(id) {
    return state.users.find((u) => u.id === id) || null;
  }

  function normalizeUserQuotaState(user, now = new Date()) {
    let changed = false;

    // Normalize tier if expired
    const activePaidTier =
      (user.tier === 'basic' || user.tier === 'pro') &&
      (!user.subscriptionExpiresAt || new Date(user.subscriptionExpiresAt) > now)
        ? user.tier
        : 'free';

    if (user.tier && user.tier !== 'free' && activePaidTier === 'free') {
      user.tier = 'free';
      changed = true;
    }
    if (!user.tier) {
      user.tier = 'free';
      changed = true;
    }

    // Reset 1-week temporary free window for User role when 7 days have elapsed
    if (user.role === 'user') {
      const startedAt = user.weeklyWindowStartedAt ? new Date(user.weeklyWindowStartedAt) : null;
      if (!startedAt || now.getTime() - startedAt.getTime() >= ONE_WEEK_MS) {
        user.weeklyWindowStartedAt = now.toISOString();
        user.weeklyChatsUsed = 0;
        changed = true;
      }
    }

    if (changed) saveToDisk();
    return activePaidTier;
  }

  function getUsageStatus(user, now = new Date()) {
    const tier = normalizeUserQuotaState(user, now);
    const todayKey = getTodayKey(now);

    if (tier === 'pro') {
      return {
        tier: 'pro',
        planLabel: 'Pro ($45/mo)',
        used: Number(user.dailyChats?.[todayKey] || 0),
        limit: 'unlimited',
        remaining: 'unlimited',
        limitType: 'unlimited',
        resetAt: null,
        limitReached: false
      };
    }

    if (tier === 'basic') {
      const usedToday = Number(user.dailyChats?.[todayKey] || 0);
      const limit = PRICING_PLANS.BASIC_DAILY_CHAT_LIMIT;
      return {
        tier: 'basic',
        planLabel: 'Basic ($25/mo)',
        used: usedToday,
        limit,
        remaining: Math.max(0, limit - usedToday),
        limitType: 'daily',
        resetAt: null,
        limitReached: usedToday >= limit
      };
    }

    // Free Tier
    if (user.role === 'creator') {
      const used = Number(user.permanentChatsUsed || 0);
      const limit = PRICING_PLANS.CREATOR_FREE_PERMANENT_CHATS;
      return {
        tier: 'free',
        planLabel: 'Free Creator (5 permanent)',
        used,
        limit,
        remaining: Math.max(0, limit - used),
        limitType: 'permanent',
        resetAt: null,
        limitReached: used >= limit
      };
    }

    // User Free Tier: 10 temporary chats with 1-week (7-day) gap
    const used = Number(user.weeklyChatsUsed || 0);
    const limit = PRICING_PLANS.USER_WEEKLY_FREE_CHATS;
    const windowStart = new Date(user.weeklyWindowStartedAt || now);
    const resetAt = new Date(windowStart.getTime() + ONE_WEEK_MS).toISOString();

    return {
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

  function sanitizeUser(user, now = new Date()) {
    if (!user) return null;
    const quota = getUsageStatus(user, now);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      tier: quota.tier,
      authProvider: user.authProvider || 'password',
      picture: user.picture || null,
      subscriptionExpiresAt: user.subscriptionExpiresAt || null,
      createdAt: user.createdAt,
      quota
    };
  }

  function registerOrSignIn({ email, password, name = '', role = 'user', mode = 'register', now = new Date() }) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (!password || String(password).length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const cleanRole = role === 'creator' ? 'creator' : 'user';
    const existing = findByEmail(normalizedEmail);

    if (mode === 'login') {
      if (!existing || !verifyPassword(password, existing.passwordHash)) {
        throw new Error('Invalid email or password.');
      }
      if (cleanRole !== existing.role) {
        existing.role = cleanRole;
        saveToDisk();
      }
      return { user: existing, token: signSessionToken(existing.id) };
    }

    if (existing) {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }

    const user = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      name: String(name || normalizedEmail.split('@')[0]).trim(),
      role: cleanRole,
      tier: 'free',
      passwordHash: hashPassword(password),
      subscriptionExpiresAt: null,
      permanentChatsUsed: 0,
      weeklyChatsUsed: 0,
      weeklyWindowStartedAt: now.toISOString(),
      dailyChats: {},
      createdAt: now.toISOString()
    };

    state.users.push(user);
    saveToDisk();
    return { user, token: signSessionToken(user.id) };
  }

  function signInWithGoogle({ email, name = '', googleSub, picture = null, role = 'user', now = new Date() }) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      throw new Error('Google account did not return an email address.');
    }
    const cleanRole = role === 'creator' ? 'creator' : 'user';
    let user = findByEmail(normalizedEmail);

    if (user) {
      user.googleSub = googleSub || user.googleSub;
      user.picture = picture || user.picture || null;
      user.authProvider = user.passwordHash ? `${user.authProvider || 'password'}+google` : 'google';
      if (cleanRole !== user.role) {
        user.role = cleanRole;
      }
      saveToDisk();
      return { user, token: signSessionToken(user.id) };
    }

    user = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      name: String(name || normalizedEmail.split('@')[0]).trim(),
      role: cleanRole,
      tier: 'free',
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

    state.users.push(user);
    saveToDisk();
    return { user, token: signSessionToken(user.id) };
  }

  function checkChatAllowed(userId, now = new Date()) {
    const user = findById(userId);
    if (!user) return { allowed: false, code: 'UNAUTHORIZED', status: 401 };

    const quota = getUsageStatus(user, now);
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

  function recordChatUsage(userId, now = new Date()) {
    const user = findById(userId);
    if (!user) return null;
    const tier = normalizeUserQuotaState(user, now);
    const todayKey = getTodayKey(now);

    if (!user.dailyChats) user.dailyChats = {};
    user.dailyChats[todayKey] = Number(user.dailyChats[todayKey] || 0) + 1;

    if (tier === 'free') {
      if (user.role === 'creator') {
        user.permanentChatsUsed = Number(user.permanentChatsUsed || 0) + 1;
      } else {
        user.weeklyChatsUsed = Number(user.weeklyChatsUsed || 0) + 1;
      }
    }

    saveToDisk();
    return sanitizeUser(user, now);
  }

  function activateSubscriptionPlan(userId, plan = 'basic', paymentMeta = {}, now = new Date()) {
    const user = findById(userId);
    if (!user) throw new Error('User not found.');
    const cleanPlan = plan === 'pro' ? 'pro' : 'basic';

    user.tier = cleanPlan;
    const expires = new Date(now);
    expires.setDate(expires.getDate() + 30);
    user.subscriptionExpiresAt = expires.toISOString();

    const amountUsd =
      cleanPlan === 'pro'
        ? PRICING_PLANS.PRO_MONTHLY_PRICE_USD
        : PRICING_PLANS.BASIC_MONTHLY_PRICE_USD;

    state.payments.push({
      id: crypto.randomUUID(),
      userId: user.id,
      plan: cleanPlan,
      amountUsd,
      provider: paymentMeta.provider || 'sandbox',
      reference: paymentMeta.reference || null,
      createdAt: now.toISOString()
    });

    saveToDisk();
    return sanitizeUser(user, now);
  }

  return {
    findById,
    findByEmail,
    verifySessionToken,
    sanitizeUser,
    registerOrSignIn,
    signInWithGoogle,
    checkChatAllowed,
    recordChatUsage,
    activateSubscriptionPlan
  };
}
