import test from 'node:test';
import assert from 'node:assert/strict';
import { detectLanguage } from '../src/nlp/language.js';
import { parseYouTubeRss } from '../src/collector/youtube.js';
import { retrieveRelevantChunks } from '../src/nlp/rag.js';
import { createSeedKnowledgeBase } from '../src/collector/index.js';
import { createAppServer } from '../src/server.js';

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

test('HTTP server serves /api/health, /api/kb, and /api/chat in user language', async () => {
  const server = createAppServer({ env: {} });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);

    const kbRes = await fetch(`${baseUrl}/api/kb`);
    assert.equal(kbRes.status, 200);
    const kb = await kbRes.json();
    assert.equal(kb.youtube.totalChannels, 17);

    const chatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: '¿Cuáles son las redes sociales oficiales de MrBeast?'
      })
    });
    assert.equal(chatRes.status, 200);
    const chat = await chatRes.json();
    assert.equal(chat.detectedLanguage, 'es');
    assert.equal(chat.bcp47, 'es-ES');
    assert.ok(chat.reply.length > 20);
    assert.ok(Array.isArray(chat.sources) && chat.sources.length > 0);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
