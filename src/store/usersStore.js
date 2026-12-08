import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ROOT_DIR } from '../config/env.js';

export const USERS_DB_PATH = path.join(ROOT_DIR, 'data', 'users-db.json');

export const PRICING_PLANS = {
  USER_DAILY_CHAT_LIMIT: 5,
  CREATOR_DAILY_CHAT_LIMIT: 50,
  CREATOR_MONTHLY_PRICE_USD: 25,
  SAME_DAY_PASS_PRICE_USD: 2.99
};

export function getTodayKey(date = new Date()) {
  return date.toISOString().slice(0, 10); // YYYY-MM-DD UTC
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
  let state = loadFromDisk();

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
        // Fall through to fresh store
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

  function getUsageStatus(user, todayKey = getTodayKey()) {
    const dailyUsed = Number(user.dailyChats?.[todayKey] || 0);
    const sameDayPassActive = Boolean(user.sameDayPasses?.[todayKey]);
    const subscriptionActive =
      user.role === 'creator' &&
      user.subscriptionStatus === 'active' &&
      (!user.subscriptionExpiresAt || new Date(user.subscriptionExpiresAt) > new Date());

    const dailyLimit =
      user.role === 'creator'
        ? PRICING_PLANS.CREATOR_DAILY_CHAT_LIMIT
        : PRICING_PLANS.USER_DAILY_CHAT_LIMIT;

    const needsCreatorSubscription = user.role === 'creator' && !subscriptionActive;
    const limitReached = !sameDayPassActive && dailyUsed >= dailyLimit;
    const remainingToday = sameDayPassActive ? Infinity : Math.max(0, dailyLimit - dailyUsed);

    return {
      todayKey,
      dailyUsed,
      dailyLimit,
      remainingToday: sameDayPassActive ? 'unlimited' : remainingToday,
      sameDayPassActive,
      subscriptionActive,
      needsCreatorSubscription,
      limitReached
    };
  }

  function sanitizeUser(user, todayKey = getTodayKey()) {
    if (!user) return null;
    const quota = getUsageStatus(user, todayKey);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      subscriptionStatus: user.subscriptionStatus,
      subscriptionExpiresAt: user.subscriptionExpiresAt || null,
      createdAt: user.createdAt,
      quota
    };
  }

  function registerOrSignIn({ email, password, name = '', role = 'user', mode = 'register' }) {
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
      // Allow switching active portal role when signing in if desired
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
      passwordHash: hashPassword(password),
      subscriptionStatus: 'inactive',
      subscriptionExpiresAt: null,
      dailyChats: {},
      sameDayPasses: {},
      createdAt: new Date().toISOString()
    };

    state.users.push(user);
    saveToDisk();
    return { user, token: signSessionToken(user.id) };
  }

  function checkChatAllowed(userId, todayKey = getTodayKey()) {
    const user = findById(userId);
    if (!user) return { allowed: false, code: 'UNAUTHORIZED', status: 401 };

    const quota = getUsageStatus(user, todayKey);
    if (quota.needsCreatorSubscription) {
      return {
        allowed: false,
        code: 'CREATOR_SUBSCRIPTION_REQUIRED',
        status: 402,
        quota
      };
    }

    if (quota.limitReached) {
      return {
        allowed: false,
        code: 'DAILY_LIMIT_REACHED',
        status: 402,
        quota
      };
    }

    return { allowed: true, user, quota };
  }

  function recordChatUsage(userId, todayKey = getTodayKey()) {
    const user = findById(userId);
    if (!user) return null;
    if (!user.dailyChats) user.dailyChats = {};
    user.dailyChats[todayKey] = Number(user.dailyChats[todayKey] || 0) + 1;
    saveToDisk();
    return sanitizeUser(user, todayKey);
  }

  function activateCreatorSubscription(userId, paymentMeta = {}) {
    const user = findById(userId);
    if (!user) throw new Error('User not found.');
    user.role = 'creator';
    user.subscriptionStatus = 'active';
    const expires = new Date();
    expires.setDate(expires.getDate() + 30);
    user.subscriptionExpiresAt = expires.toISOString();

    state.payments.push({
      id: crypto.randomUUID(),
      userId: user.id,
      plan: 'creator_monthly',
      amountUsd: PRICING_PLANS.CREATOR_MONTHLY_PRICE_USD,
      provider: paymentMeta.provider || 'sandbox',
      reference: paymentMeta.reference || null,
      createdAt: new Date().toISOString()
    });

    saveToDisk();
    return sanitizeUser(user);
  }

  function activateSameDayPass(userId, todayKey = getTodayKey(), paymentMeta = {}) {
    const user = findById(userId);
    if (!user) throw new Error('User not found.');
    if (!user.sameDayPasses) user.sameDayPasses = {};
    user.sameDayPasses[todayKey] = {
      activatedAt: new Date().toISOString(),
      amountUsd: PRICING_PLANS.SAME_DAY_PASS_PRICE_USD,
      provider: paymentMeta.provider || 'sandbox',
      reference: paymentMeta.reference || null
    };

    state.payments.push({
      id: crypto.randomUUID(),
      userId: user.id,
      plan: 'same_day_pass',
      todayKey,
      amountUsd: PRICING_PLANS.SAME_DAY_PASS_PRICE_USD,
      provider: paymentMeta.provider || 'sandbox',
      reference: paymentMeta.reference || null,
      createdAt: new Date().toISOString()
    });

    saveToDisk();
    return sanitizeUser(user, todayKey);
  }

  return {
    findById,
    findByEmail,
    verifySessionToken,
    sanitizeUser,
    registerOrSignIn,
    checkChatAllowed,
    recordChatUsage,
    activateCreatorSubscription,
    activateSameDayPass
  };
}
