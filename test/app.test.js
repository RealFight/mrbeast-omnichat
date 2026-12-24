import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectLanguage } from '../src/nlp/language.js';
import { parseYouTubeRss } from '../src/collector/youtube.js';
import { retrieveRelevantChunks, retrieveRelevantVideos } from '../src/nlp/rag.js';
import { createSeedKnowledgeBase } from '../src/collector/index.js';
import { createUsersStore } from '../src/store/usersStore.js';
import { createAppServer } from '../src/server.js';

function extractCookie(setCookieHeader) {
  return String(setCookieHeader || '').split(';')[0];
}

test('detectLanguage identifies scripts and Latin languages accurately', () => {
  assert.equal(detectLanguage('Hello, tell me about MrBeast channels').code, 'en');
  assert.equal(detectLanguage('List all MrBeast YouTube channels and latest videos').code, 'en');
  assert.equal(detectLanguage('MrBeast के सभी यूट्यूब चैनल बताओ').code, 'hi');
  assert.equal(detectLanguage('¿Cuáles son los canales en español de MrBeast?').code, 'es');
  assert.equal(detectLanguage('Quais são os canais do MrBeast em português?').code, 'pt');
  assert.equal(detectLanguage('Quelles sont les chaînes de MrBeast en français ?').code, 'fr');
  assert.equal(detectLanguage('ما هي قنوات MrBeast الرسمية؟').code, 'ar');
  assert.equal(detectLanguage('MrBeastの公式チャンネルは？').code, 'ja');
  assert.equal(detectLanguage('MrBeast의 공식 채널은 무엇인가요?').code, 'ko');
  assert.equal(detectLanguage('Какие официальные каналы есть у MrBeast?').code, 'ru');
  assert.equal(detectLanguage('MrBeast 的官方频道有哪些？').code, 'zh');
});

test('parseYouTubeRss extracts channel title and video entries', () => {
  const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
  <feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
    <title>MrBeast</title>
    <entry>
      <yt:videoId>abc123XYZ</yt:videoId>
      <title>100 People &amp; $1,000,000 Challenge</title>
      <link rel="alternate" href="https://www.youtube.com/watch?v=abc123XYZ"/>
      <published>2026-11-30T17:00:00+00:00</published>
      <updated>2026-11-30T18:00:00+00:00</updated>
      <media:group>
        <media:description>Wild challenge video</media:description>
        <media:thumbnail url="https://i.ytimg.com/vi/abc123XYZ/hqdefault.jpg"/>
      </media:group>
    </entry>
  </feed>`;

  const parsed = parseYouTubeRss(sampleXml, {
    id: 'UCX6OQ3DkcsbYNE6H8uQQuVA',
    name: 'MrBeast',
    language: 'en'
  });

  assert.equal(parsed.liveTitle, 'MrBeast');
  assert.equal(parsed.videos.length, 1);
  assert.equal(parsed.videos[0].videoId, 'abc123XYZ');
  assert.equal(parsed.videos[0].title, '100 People & $1,000,000 Challenge');
});

test('retrieveRelevantChunks & retrieveRelevantVideos match cross-lingual queries', () => {
  const kb = createSeedKnowledgeBase();
  kb.youtube.channels[0].videos = [
    {
      videoId: 'vid1',
      title: '$1 vs $1,000,000 Yacht!',
      url: 'https://www.youtube.com/watch?v=vid1',
      publishedAt: '2026-12-01T00:00:00Z'
    }
  ];
  const hiChunks = retrieveRelevantChunks(kb, 'MrBeast के इंस्टाग्राम और यूट्यूब चैनल बताओ');
  assert.ok(hiChunks.length > 0);
  const vids = retrieveRelevantVideos(kb, 'Tell me about MrBeast yacht video');
  assert.equal(vids.length, 1);
  assert.equal(vids[0].videoId, 'vid1');
});

test('User 1-week reset window vs Creator 5 permanent chats work properly in store', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mrbeast-store-test-'));
  const store = createUsersStore(path.join(tmpDir, 'users.json'), 'test-secret', '');

  try {
    const day0 = new Date('2026-12-01T10:00:00Z');
    const day8 = new Date('2026-12-09T10:00:00Z');

    const { user: viewer } = await store.registerOrSignIn({
      email: 'v@example.com',
      password: 'password123',
      role: 'user',
      now: day0
    });
    for (let i = 0; i < 10; i += 1) {
      assert.equal((await store.checkChatAllowed(viewer.id, day0)).allowed, true);
      await store.recordChatUsage(viewer.id, day0);
    }
    assert.equal((await store.checkChatAllowed(viewer.id, day0)).allowed, false);

    const afterWeek = await store.checkChatAllowed(viewer.id, day8);
    assert.equal(afterWeek.allowed, true);
    assert.equal(afterWeek.quota.used, 0);

    const { user: creator } = await store.registerOrSignIn({
      email: 'c@example.com',
      password: 'password123',
      role: 'creator',
      now: day0
    });
    for (let i = 0; i < 5; i += 1) {
      assert.equal((await store.checkChatAllowed(creator.id, day0)).allowed, true);
      await store.recordChatUsage(creator.id, day0);
    }
    assert.equal((await store.checkChatAllowed(creator.id, day0)).allowed, false);
    assert.equal((await store.checkChatAllowed(creator.id, day8)).allowed, false);
  } finally {
    await store.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Server supports free tiers, Basic/Pro upgrades, Stripe webhook, streaming, saved threads, Studio, and Trivia', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mrbeast-bot-test-'));
  const tmpUsersDb = path.join(tmpDir, 'users-db.json');
  const webhookSecret = 'whsec_test_12345';
  const server = createAppServer({
    env: { STRIPE_WEBHOOK_SECRET: webhookSecret },
    usersDbPath: tmpUsersDb,
    databaseUrl: ''
  });

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const regCreatorRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Creator Account',
        email: 'creator@example.com',
        password: 'password123',
        role: 'creator'
      })
    });
    assert.equal(regCreatorRes.status, 201);
    const creatorJson = await regCreatorRes.json();
    const creatorCookie = extractCookie(regCreatorRes.headers.get('set-cookie'));

    // Streaming SSE chat + saved thread creation
    const streamRes = await fetch(`${baseUrl}/api/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ message: '¿Cuáles son los canales de MrBeast?' })
    });
    assert.equal(streamRes.status, 200);
    const sseText = await streamRes.text();
    assert.ok(sseText.includes('"type":"done"'));

    const threadsRes = await fetch(`${baseUrl}/api/chats`, {
      headers: { Cookie: creatorCookie }
    });
    const threadsData = await threadsRes.json();
    assert.equal(threadsData.threads.length, 1);
    const threadId = threadsData.threads[0].id;

    // 4 more standard chats to hit 5 permanent limit
    for (let i = 2; i <= 5; i += 1) {
      const r = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
        body: JSON.stringify({ message: `Chat ${i}`, threadId })
      });
      assert.equal(r.status, 200);
    }

    const blocked = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ message: '6th chat' })
    });
    assert.equal(blocked.status, 402);

    // Simulate verified Stripe webhook activating Pro ($45/mo)
    const eventBody = JSON.stringify({
      id: 'evt_test_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_test_1',
          customer: 'cus_test_1',
          metadata: { userId: creatorJson.user.id, plan: 'pro' }
        }
      }
    });
    const ts = Math.floor(Date.now() / 1000);
    const sig = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${ts}.${eventBody}`)
      .digest('hex');

    const whRes = await fetch(`${baseUrl}/api/billing/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'stripe-signature': `t=${ts},v1=${sig}`
      },
      body: eventBody
    });
    assert.equal(whRes.status, 200);

    const meAfter = await (await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: creatorCookie } })).json();
    assert.equal(meAfter.user.tier, 'pro');
    assert.equal(meAfter.user.quota.limit, 'unlimited');

    // Creator Studio + Trivia endpoints
    const analyzerRes = await fetch(`${baseUrl}/api/creator/analyze-titles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ niche: 'Survival challenges', language: 'en' })
    });
    assert.equal(analyzerRes.status, 200);
    assert.ok((await analyzerRes.json()).analysis.length > 20);

    const locRes = await fetch(`${baseUrl}/api/creator/localize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ title: 'I Survived 100 Hours', targetLanguages: ['en', 'es'] })
    });
    assert.equal(locRes.status, 200);
    assert.equal((await locRes.json()).localizations.length, 2);

    const triviaRes = await fetch(`${baseUrl}/api/trivia/next`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ language: 'en' })
    });
    assert.equal(triviaRes.status, 200);
    assert.equal((await triviaRes.json()).options.length, 4);

    // Delete saved thread
    const delRes = await fetch(`${baseUrl}/api/chats/${threadId}`, {
      method: 'DELETE',
      headers: { Cookie: creatorCookie }
    });
    assert.equal((await delRes.json()).ok, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('POST /api/auth/google verifies token, creates user with selected role, and issues session cookie', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mrbeast-google-test-'));
  const tmpUsersDb = path.join(tmpDir, 'users-db.json');
  const server = createAppServer({
    env: { GOOGLE_CLIENT_ID: 'test-client-id.apps.googleusercontent.com' },
    usersDbPath: tmpUsersDb,
    databaseUrl: '',
    verifyGoogleToken: async (token, clientId) => {
      assert.equal(token, 'valid-google-jwt');
      assert.equal(clientId, 'test-client-id.apps.googleusercontent.com');
      return {
        sub: 'google-sub-123',
        email: 'divkrshgaming@gmail.com',
        name: 'Divkrsh Gaming',
        picture: 'https://example.com/avatar.png'
      };
    }
  });

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const gRes = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'valid-google-jwt', role: 'creator' })
    });
    assert.equal(gRes.status, 200);
    const gData = await gRes.json();
    assert.equal(gData.user.email, 'divkrshgaming@gmail.com');
    assert.equal(gData.user.role, 'creator');
    assert.equal(gData.user.authProvider, 'google');
    assert.equal(gData.user.quota.limit, 5);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Admin account seeding, reservation guard, RBAC, user management, password change, and Google Admin sign-in', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mrbeast-admin-test-'));
  const tmpUsersDb = path.join(tmpDir, 'users-db.json');
  const adminEmail = 'divkrshgaming@gmail.com';
  const adminPass = 'InitialAdminPass123!';

  const server = createAppServer({
    env: {
      ADMIN_EMAIL: adminEmail,
      ADMIN_PASSWORD: adminPass,
      GOOGLE_CLIENT_ID: 'test-client-id.apps.googleusercontent.com'
    },
    usersDbPath: tmpUsersDb,
    databaseUrl: '',
    verifyGoogleToken: async () => ({
      sub: 'google-admin-sub',
      email: adminEmail,
      name: 'Divkrsh Admin',
      picture: 'https://example.com/admin.png'
    })
  });

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Public registration with reserved ADMIN_EMAIL is rejected
    const hijackRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Hijacker',
        email: adminEmail,
        password: 'password123',
        role: 'user'
      })
    });
    assert.equal(hijackRes.status, 400);

    // 2. Regular user can register, receives 403 on admin endpoints
    const regUserRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Regular Fan',
        email: 'fan@example.com',
        password: 'password123',
        role: 'user'
      })
    });
    assert.equal(regUserRes.status, 201);
    const fanData = await regUserRes.json();
    const fanCookie = regUserRes.headers.get('set-cookie').split(';')[0];
    assert.equal(fanData.user.isAdmin, false);

    const unauthAdminRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: fanCookie }
    });
    assert.equal(unauthAdminRes.status, 403);

    // 3. Seeded Admin logs in with email + ADMIN_PASSWORD
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: adminPass })
    });
    assert.equal(adminLoginRes.status, 200);
    const adminLoginData = await adminLoginRes.json();
    const adminCookie = adminLoginRes.headers.get('set-cookie').split(';')[0];
    assert.equal(adminLoginData.user.isAdmin, true);
    assert.equal(adminLoginData.user.role, 'admin');
    assert.equal(adminLoginData.user.tier, 'pro');
    assert.equal(adminLoginData.user.quota.limit, 'unlimited');

    // 4. Admin overview lists seeded Admin + regular fan
    const overviewRes = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Cookie: adminCookie }
    });
    assert.equal(overviewRes.status, 200);
    const overview = await overviewRes.json();
    assert.equal(overview.stats.totalUsers, 2);
    assert.equal(overview.stats.admins, 1);

    // 5. Admin updates fan user tier -> basic & resets quota
    const patchRes = await fetch(`${baseUrl}/api/admin/users/${fanData.user.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ role: 'creator', tier: 'basic', resetQuota: true })
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.user.role, 'creator');
    assert.equal(patched.user.tier, 'basic');

    // 6. Admin deletes non-admin user
    const delRes = await fetch(`${baseUrl}/api/admin/users/${fanData.user.id}`, {
      method: 'DELETE',
      headers: { Cookie: adminCookie }
    });
    assert.equal(delRes.status, 200);

    // 7. Admin changes password and logs in with new password
    const newPass = 'UpdatedBeastAdmin456!';
    const chPassRes = await fetch(`${baseUrl}/api/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ currentPassword: adminPass, newPassword: newPass })
    });
    assert.equal(chPassRes.status, 200);

    const reloginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: newPass })
    });
    assert.equal(reloginRes.status, 200);
    assert.equal((await reloginRes.json()).user.isAdmin, true);

    // 8. Google Sign-In for ADMIN_EMAIL also keeps/grants Admin privileges
    const googleAdminRes = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'valid-google-jwt', role: 'user' })
    });
    assert.equal(googleAdminRes.status, 200);
    const googleAdmin = await googleAdminRes.json();
    assert.equal(googleAdmin.user.email, adminEmail);
    assert.equal(googleAdmin.user.isAdmin, true);
    assert.equal(googleAdmin.user.role, 'admin');
    assert.equal(googleAdmin.user.quota.limit, 'unlimited');
    assert.equal(googleAdmin.user.authProvider, 'password+google');

    // Second Google Sign-In must not duplicate authProvider (e.g. password+google+google)
    const googleAdminRes2 = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'valid-google-jwt', role: 'user' })
    });
    assert.equal(googleAdminRes2.status, 200);
    assert.equal((await googleAdminRes2.json()).user.authProvider, 'password+google');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
