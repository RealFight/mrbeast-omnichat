import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectLanguage } from '../src/nlp/language.js';
import { parseYouTubeRss } from '../src/collector/youtube.js';
import { retrieveRelevantChunks } from '../src/nlp/rag.js';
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

test('retrieveRelevantChunks matches cross-lingual queries to MrBeast platforms', () => {
  const kb = createSeedKnowledgeBase();
  const hiChunks = retrieveRelevantChunks(kb, 'MrBeast के इंस्टाग्राम और यूट्यूब चैनल बताओ');
  assert.ok(hiChunks.length > 0);
  assert.ok(hiChunks.some((c) => c.category === 'social' || c.category === 'youtube'));
});

test('User 1-week reset window vs Creator 5 permanent chats work properly in store', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mrbeast-store-test-'));
  const store = createUsersStore(path.join(tmpDir, 'users.json'), 'test-secret');

  try {
    const day0 = new Date('2026-12-01T10:00:00Z');
    const day8 = new Date('2026-12-09T10:00:00Z'); // > 1 week gap

    const { user: viewer } = store.registerOrSignIn({
      email: 'v@example.com',
      password: 'password123',
      role: 'user',
      now: day0
    });
    for (let i = 0; i < 10; i += 1) {
      assert.equal(store.checkChatAllowed(viewer.id, day0).allowed, true);
      store.recordChatUsage(viewer.id, day0);
    }
    assert.equal(store.checkChatAllowed(viewer.id, day0).allowed, false);
    // After 1-week gap, User resets to 10 temporary free chats
    const afterWeek = store.checkChatAllowed(viewer.id, day8);
    assert.equal(afterWeek.allowed, true);
    assert.equal(afterWeek.quota.used, 0);

    const { user: creator } = store.registerOrSignIn({
      email: 'c@example.com',
      password: 'password123',
      role: 'creator',
      now: day0
    });
    for (let i = 0; i < 5; i += 1) {
      assert.equal(store.checkChatAllowed(creator.id, day0).allowed, true);
      store.recordChatUsage(creator.id, day0);
    }
    assert.equal(store.checkChatAllowed(creator.id, day0).allowed, false);
    // Creator 5 free chats are permanent (still blocked after 1 week!)
    assert.equal(store.checkChatAllowed(creator.id, day8).allowed, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('HTTP server enforces free limits and upgrades to Basic ($25) and Pro ($45) + serves PNG logos', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mrbeast-bot-test-'));
  const tmpUsersDb = path.join(tmpDir, 'users-db.json');
  const server = createAppServer({ env: {}, usersDbPath: tmpUsersDb });

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Register as Creator (starts free with 5 permanent free chats)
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
    const creatorCookie = extractCookie(regCreatorRes.headers.get('set-cookie'));

    for (let i = 1; i <= 5; i += 1) {
      const chatRes = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
        body: JSON.stringify({ message: '¿Cuáles son las redes sociales oficiales de MrBeast?' })
      });
      assert.equal(chatRes.status, 200);
      const chatData = await chatRes.json();
      assert.equal(chatData.quota.used, i);
    }

    // 6th chat blocked (402 FREE_LIMIT_REACHED) -> upgrade to Basic ($25/mo)
    const creatorBlocked = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ message: 'More info' })
    });
    assert.equal(creatorBlocked.status, 402);
    assert.equal((await creatorBlocked.json()).code, 'FREE_LIMIT_REACHED');

    const basicRes = await fetch(`${baseUrl}/api/billing/sandbox-complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ plan: 'basic' })
    });
    assert.equal(basicRes.status, 200);
    assert.equal((await basicRes.json()).user.tier, 'basic');

    // Upgrade from Basic ($25) to Pro ($45)
    const proRes = await fetch(`${baseUrl}/api/billing/sandbox-complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ plan: 'pro' })
    });
    assert.equal(proRes.status, 200);
    const proData = await proRes.json();
    assert.equal(proData.user.tier, 'pro');
    assert.equal(proData.user.quota.limit, 'unlimited');

    const chatAfterUpgrade = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ message: 'List all MrBeast channels' })
    });
    assert.equal(chatAfterUpgrade.status, 200);

    // 2. Register as User -> 10 temporary free chats, 11th returns 402
    const regUserRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Viewer Account',
        email: 'viewer@example.com',
        password: 'password123',
        role: 'user'
      })
    });
    assert.equal(regUserRes.status, 201);
    const userCookie = extractCookie(regUserRes.headers.get('set-cookie'));

    for (let i = 1; i <= 10; i += 1) {
      const r = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userCookie },
        body: JSON.stringify({ message: 'MrBeast info' })
      });
      assert.equal(r.status, 200);
    }
    const userBlocked = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userCookie },
      body: JSON.stringify({ message: '11th message' })
    });
    assert.equal(userBlocked.status, 402);

    // 3. Check all 5 attached-image PNG color variants are served
    for (const file of [
      'logo-beast-cyan.png',
      'logo-beast-chrome-blue.png',
      'logo-beast-chrome-red.png',
      'logo-beast-chrome-gold.png',
      'logo-beast-chrome-green.png'
    ]) {
      const imgRes = await fetch(`${baseUrl}/assets/${file}`);
      assert.equal(imgRes.status, 200);
      assert.equal(imgRes.headers.get('content-type'), 'image/png');
    }

    // 4. Google Sign-In returns 503 when GOOGLE_CLIENT_ID is unconfigured
    const gUnconf = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: 'fake-token', role: 'user' })
    });
    assert.equal(gUnconf.status, 503);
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
    const meRes = await fetch(`${baseUrl}/api/auth/me`);
    const meData = await meRes.json();
    assert.equal(meData.googleClientId, 'test-client-id.apps.googleusercontent.com');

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
    assert.equal(gData.user.picture, 'https://example.com/avatar.png');
    assert.equal(gData.user.quota.limit, 5);

    const cookie = extractCookie(gRes.headers.get('set-cookie'));
    const chatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ message: 'Tell me about MrBeast' })
    });
    assert.equal(chatRes.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
