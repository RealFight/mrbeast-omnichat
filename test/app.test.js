import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectLanguage } from '../src/nlp/language.js';
import { parseYouTubeRss } from '../src/collector/youtube.js';
import { retrieveRelevantChunks } from '../src/nlp/rag.js';
import { createSeedKnowledgeBase } from '../src/collector/index.js';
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

test('Auth roles, daily chat limits, same-day pass, and $25 Creator subscription work end-to-end', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mrbeast-bot-test-'));
  const tmpUsersDb = path.join(tmpDir, 'users-db.json');
  const server = createAppServer({ env: {}, usersDbPath: tmpUsersDb });

  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Health & brand check
    const health = await (await fetch(`${baseUrl}/api/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.appName, 'Mr. Beast Bot');

    // Unauthenticated chat blocked (401)
    const unauthChat = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Hello' })
    });
    assert.equal(unauthChat.status, 401);

    // 1. Register as User (free 5 chats/day)
    const regUserRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Viewer One',
        email: 'viewer@example.com',
        password: 'password123',
        role: 'user'
      })
    });
    assert.equal(regUserRes.status, 201);
    const userCookie = extractCookie(regUserRes.headers.get('set-cookie'));

    // Send 5 chats within 1-day limit
    for (let i = 1; i <= 5; i += 1) {
      const chatRes = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: userCookie },
        body: JSON.stringify({ message: '¿Cuáles son las redes sociales oficiales de MrBeast?' })
      });
      assert.equal(chatRes.status, 200);
      const chatData = await chatRes.json();
      assert.equal(chatData.detectedLanguage, 'es');
      assert.equal(chatData.quota.dailyUsed, i);
    }

    // 6th chat on same day hits paywall (402 DAILY_LIMIT_REACHED)
    const blockedChatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userCookie },
      body: JSON.stringify({ message: 'Tell me more' })
    });
    assert.equal(blockedChatRes.status, 402);
    const blockedData = await blockedChatRes.json();
    assert.equal(blockedData.code, 'DAILY_LIMIT_REACHED');

    // Pay for Same-Day Pass ($2.99 sandbox test) -> unlocks 6th chat same day
    const passRes = await fetch(`${baseUrl}/api/billing/sandbox-complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userCookie },
      body: JSON.stringify({ plan: 'same_day_pass' })
    });
    assert.equal(passRes.status, 200);
    const passData = await passRes.json();
    assert.equal(passData.user.quota.sameDayPassActive, true);

    const unlockedChatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: userCookie },
      body: JSON.stringify({ message: 'List MrBeast channels' })
    });
    assert.equal(unlockedChatRes.status, 200);

    // 2. Register as Creator -> requires $25/mo subscription before chatting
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

    const creatorBlocked = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ message: 'Hello' })
    });
    assert.equal(creatorBlocked.status, 402);
    assert.equal((await creatorBlocked.json()).code, 'CREATOR_SUBSCRIPTION_REQUIRED');

    // Activate $25/mo Creator Subscription
    const subRes = await fetch(`${baseUrl}/api/billing/sandbox-complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ plan: 'creator_monthly' })
    });
    assert.equal(subRes.status, 200);
    const subData = await subRes.json();
    assert.equal(subData.user.quota.subscriptionActive, true);
    assert.equal(subData.user.quota.dailyLimit, 50);

    const creatorChat = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: creatorCookie },
      body: JSON.stringify({ message: 'Hello MrBeast Bot' })
    });
    assert.equal(creatorChat.status, 200);

    // Check multi-color Mr. Beast Bot SVG logos are served
    for (const color of ['cyan', 'pink', 'gold', 'emerald']) {
      const svgRes = await fetch(`${baseUrl}/assets/logo-mrbeast-${color}.svg`);
      assert.equal(svgRes.status, 200);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
