import { detectLanguage } from './language.js';
import { retrieveRelevantChunks, retrieveRelevantVideos } from './rag.js';

const LOCALIZED_STRINGS = {
  en: {
    intro: 'Here is what I found from the collected MrBeast omnichannel database:',
    sourcesLabel: 'Verified Sources',
    aiTip: 'Tip: Add GEMINI_API_KEY in .env for full natural AI conversation in every language.'
  },
  hi: {
    intro: 'MrBeast के एकत्रित सभी आधिकारिक प्लेटफॉर्म डेटा से मिली जानकारी:',
    sourcesLabel: 'सत्यापित स्रोत',
    aiTip: 'सुझाव: हर भाषा में पूर्ण प्राकृतिक AI बातचीत के लिए .env में GEMINI_API_KEY जोड़ें।'
  },
  es: {
    intro: 'Esto es lo que encontré en la base de datos omnicanal oficial de MrBeast:',
    sourcesLabel: 'Fuentes verificadas',
    aiTip: 'Consejo: Agrega GEMINI_API_KEY en .env para conversación natural completa con IA en cualquier idioma.'
  },
  pt: {
    intro: 'Aqui está o que encontrei na base de dados oficial omnicanal do MrBeast:',
    sourcesLabel: 'Fontes verificadas',
    aiTip: 'Dica: Adicione GEMINI_API_KEY no .env para conversas naturais com IA em todos os idiomas.'
  },
  fr: {
    intro: 'Voici ce que j’ai trouvé dans la base de données officielle omnicanale de MrBeast :',
    sourcesLabel: 'Sources vérifiées',
    aiTip: 'Astuce : Ajoutez GEMINI_API_KEY dans .env pour une conversation IA complète dans toutes les langues.'
  },
  ar: {
    intro: 'إليك ما وجدته من قاعدة بيانات MrBeast الرسمية المجمعة عبر جميع المنصات:',
    sourcesLabel: 'المصادر الموثقة',
    aiTip: 'نصيحة: أضف GEMINI_API_KEY في ملف .env للحصول على محادثة ذكاء اصطناعي طبيعية بجميع اللغات.'
  },
  ru: {
    intro: 'Вот что найдено в собранной официальной базе данных MrBeast по всем платформам:',
    sourcesLabel: 'Проверенные источники',
    aiTip: 'Совет: добавьте GEMINI_API_KEY в .env для полноценного общения на любом языке.'
  },
  de: {
    intro: 'Hier sind die Informationen aus der gesammelten offiziellen MrBeast-Datenbank:',
    sourcesLabel: 'Verifizierte Quellen',
    aiTip: 'Tipp: Fügen Sie GEMINI_API_KEY in .env hinzu, um natürliche KI-Gespräche in jeder Sprache zu führen.'
  },
  ja: {
    intro: 'MrBeastの公式マルチプラットフォームデータベースから見つかった情報です:',
    sourcesLabel: '検証済みソース',
    aiTip: 'ヒント: すべての言語で自然なAI会話を行うには .env に GEMINI_API_KEY を追加してください。'
  },
  ko: {
    intro: '수집된 MrBeast 공식 멀티플랫폼 데이터베이스에서 찾은 정보입니다:',
    sourcesLabel: '확인된 출처',
    aiTip: '팁: 모든 언어에서 자연스러운 AI 대화를 원하시면 .env에 GEMINI_API_KEY를 추가하세요.'
  },
  zh: {
    intro: '以下是从收集的 MrBeast 官方全平台数据库中找到的信息：',
    sourcesLabel: '已验证来源',
    aiTip: '提示：在 .env 中添加 GEMINI_API_KEY 即可解锁全语言自然 AI 对话。'
  },
  bn: {
    intro: 'সংগৃহীত MrBeast অফিসিয়াল ডাটাবেস থেকে পাওয়া তথ্য:',
    sourcesLabel: 'যাচাইকৃত উৎস',
    aiTip: 'টিপস: সব ভাষায় সম্পূর্ণ AI কথোপকথনের জন্য .env-এ GEMINI_API_KEY যোগ করুন।'
  },
  id: {
    intro: 'Berikut informasi dari basis data resmi MrBeast di seluruh platform:',
    sourcesLabel: 'Sumber terverifikasi',
    aiTip: 'Tips: Tambahkan GEMINI_API_KEY di .env untuk percakapan AI alami dalam semua bahasa.'
  },
  tr: {
    intro: 'Toplanan resmi MrBeast çoklu platform veritabanından bulunan bilgiler:',
    sourcesLabel: 'Doğrulanmış Kaynaklar',
    aiTip: 'İpucu: Tüm dillerde doğal yapay zeka sohbeti için .env dosyasına GEMINI_API_KEY ekleyin.'
  },
  ur: {
    intro: 'MrBeast کے جمع کردہ آفیشل پلیٹ فارم ڈیٹا سے حاصل شدہ معلومات:',
    sourcesLabel: 'تصدیق شدہ ذرائع',
    aiTip: 'مشورہ: تمام زبانوں میں مکمل AI گفتگو کے لیے .env میں GEMINI_API_KEY شامل کریں۔'
  }
};

function buildSystemInstruction(langMeta, kb, chunks) {
  const contextText = chunks
    .map((c, idx) => `[Source ${idx + 1}: ${c.title} | ${c.url}]\n${c.text}`)
    .join('\n\n');

  const languageDirective =
    langMeta.code === 'auto'
      ? 'Detect the exact language of the user message and reply EXCLUSIVELY in that exact same language.'
      : `Reply EXCLUSIVELY in ${langMeta.name} (${langMeta.nativeName}, code: ${langMeta.code}). If the user clearly wrote in another language, match the user's exact spoken/written language.`;

  return [
    'You are Mr. Beast Bot, an accurate, helpful assistant grounded in verified data collected from MrBeast (Jimmy Donaldson) across YouTube (17 official channels including English and localized Spanish, Portuguese, Hindi, French, and Russian channels plus YouTube multi-language audio tracks), Instagram (@mrbeast), X/Twitter (@MrBeast), Facebook (MrBeast6000), Threads (@mrbeast), Twitch (mrbeast6000), Wikipedia/Wikidata, and official ventures (Feastables, Beast Philanthropy, Team Trees, Team Seas, MrBeast Store).',
    languageDirective,
    'Always organize answers cleanly and concisely using Markdown headings, bullet lists, and clickable URLs. If the user asks for ALL social accounts and latest videos, briefly list EVERY verified social platform handle + URL (YouTube, Instagram, X, Facebook, Threads, Twitch) AND the top latest videos from each active YouTube channel so nothing is omitted or cut off.',
    'Only state facts present in the Verified Context below. If specific real-time metrics (such as Instagram/X post feeds without API credentials) are unavailable, transparently state that those platform API tokens are not currently configured while still providing the verified handle and URL.',
    `Last Knowledge Base Sync: ${kb.lastSyncedAt || 'Seed / Not synced yet'}`,
    '',
    '=== VERIFIED CONTEXT ===',
    contextText
  ].join('\n');
}

export async function callGemini(apiKey, systemInstruction, message, history = [], { maxOutputTokens = 2048, temperature = 0.4 } = {}) {
  const contents = [
    ...history.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    })),
    { role: 'user', parts: [{ text: message }] }
  ];

  // Use fast non-thinking gemini-3.5-flash-lite first (avoids 50s thought latency & truncation)
  const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
  let lastError = null;

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents,
            generationConfig: { temperature, maxOutputTokens }
          }),
          signal: AbortSignal.timeout(25000)
        }
      );

      if (!res.ok) {
        lastError = new Error(`Gemini API HTTP ${res.status} (${model})`);
        continue;
      }
      const data = await res.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const reply = parts.filter((p) => !p.thought && p.text).map((p) => p.text).join('').trim();
      if (!reply) {
        lastError = new Error(`Empty Gemini response (${model})`);
        continue;
      }
      return { reply, model };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Gemini API call failed');
}

async function streamGemini(apiKey, systemInstruction, message, history = [], onDelta) {
  const contents = [
    ...history.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    })),
    { role: 'user', parts: [{ text: message }] }
  ];

  const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'];
  let lastError = null;

  for (const model of models) {
    let fullText = '';
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: systemInstruction }] },
            contents,
            generationConfig: { temperature: 0.4, maxOutputTokens: 2048 }
          }),
          signal: AbortSignal.timeout(30000)
        }
      );

      if (!res.ok || !res.body) {
        lastError = new Error(`Gemini Stream HTTP ${res.status} (${model})`);
        continue;
      }

      const decoder = new TextDecoder();
      let buffer = '';

      for await (const chunk of res.body) {
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(jsonStr);
            const parts = parsed.candidates?.[0]?.content?.parts || [];
            const partText = parts.filter((p) => !p.thought && p.text).map((p) => p.text).join('');
            if (partText) {
              fullText += partText;
              onDelta?.(partText);
            }
          } catch {
            // Ignore partial/malformed SSE chunk
          }
        }
      }

      if (fullText.trim()) {
        return { reply: fullText.trim(), model };
      }
      lastError = new Error(`Empty Gemini stream (${model})`);
    } catch (err) {
      if (fullText.trim()) {
        return { reply: fullText.trim(), model };
      }
      lastError = err;
    }
  }

  throw lastError || new Error('Gemini stream failed');
}

function pcm16ToWavBuffer(pcmBuffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

/**
 * Synthesizes natural multilingual speech audio (WAV) via Gemini TTS.
 */
export async function synthesizeSpeechWav({ text, env = process.env }) {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is required for neural cloud TTS.');
  }

  const rawClean = String(text || '')
    .replace(/^---+\s*$/gm, ' ')
    .replace(/^#+\s*/gm, '')
    .replace(/\*\*|_/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Keep cloud TTS crisp (~350 chars at sentence boundary) so synthesis completes in ~3-6s without 502 timeouts
  let cleanText = rawClean.slice(0, 350);
  if (rawClean.length > 350) {
    const lastStop = Math.max(cleanText.lastIndexOf('.'), cleanText.lastIndexOf('!'), cleanText.lastIndexOf('?'));
    if (lastStop > 120) cleanText = cleanText.slice(0, lastStop + 1);
  }

  if (!cleanText) throw new Error('Text is required for speech synthesis.');

  const ttsModels = ['gemini-3.8-flash-tts', 'gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts'];
  let lastError = null;

  for (const model of ttsModels) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: cleanText }] }],
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
            }
          }),
          signal: AbortSignal.timeout(15000)
        }
      );

      if (!res.ok) {
        lastError = new Error(`Gemini TTS HTTP ${res.status} (${model})`);
        continue;
      }

      const json = await res.json();
      const inline = json.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inline?.data) {
        lastError = new Error(`No audio data returned by Gemini TTS (${model}).`);
        continue;
      }

      const rawBuf = Buffer.from(inline.data, 'base64');
      if (inline.mimeType && inline.mimeType.includes('wav')) {
        return rawBuf;
      }
      const rateMatch = String(inline.mimeType || '').match(/rate=(\d+)/);
      const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
      return pcm16ToWavBuffer(rawBuf, sampleRate);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Gemini TTS failed.');
}

async function callOpenAI(apiKey, systemInstruction, message, history = []) {
  const messages = [
    { role: 'system', content: systemInstruction },
    ...history.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content
    })),
    { role: 'user', content: message }
  ];

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages,
      temperature: 0.4,
      max_tokens: 900
    }),
    signal: AbortSignal.timeout(20000)
  });

  if (!res.ok) {
    throw new Error(`OpenAI API HTTP ${res.status}`);
  }
  const data = await res.json();
  const reply = data.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('Empty OpenAI response');
  return reply;
}

/**
 * Translates text cleanly via MyMemory public translation API when no LLM key is set
 * and the user asks in a non-English language. Falls back silently on network failure.
 */
async function tryFreeTranslate(text, targetLang) {
  if (!targetLang || targetLang === 'en') return null;
  try {
    const chunks = text.slice(0, 480);
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunks)}&langpair=en|${encodeURIComponent(targetLang)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    const json = await res.json();
    const translated = json?.responseData?.translatedText;
    if (translated && !translated.toUpperCase().includes('MYMEMORY WARNING')) {
      return translated;
    }
    return null;
  } catch {
    return null;
  }
}

async function buildFallbackReply(langMeta, kb, chunks, message) {
  const strings = LOCALIZED_STRINGS[langMeta.code] || LOCALIZED_STRINGS.en;
  const lines = [strings.intro, ''];

  const summaryItems = chunks.slice(0, 4).map((c) => `**${c.title}**\n${c.text}`);
  let body = summaryItems.join('\n\n');

  if (langMeta.code !== 'en') {
    const translatedHeader = await tryFreeTranslate(
      chunks
        .slice(0, 2)
        .map((c) => `${c.title}: ${c.text.split('\n')[0]}`)
        .join(' '),
      langMeta.code
    );
    if (translatedHeader) {
      lines.push(translatedHeader, '');
    }
  }

  lines.push(body);
  lines.push('', `_${strings.aiTip}_`);
  return lines.join('\n');
}

/**
 * Generates a multilingual grounded chatbot response using collected MrBeast KB data.
 */
export async function generateChatResponse({ kb, message, preferredLanguage = 'auto', history = [], env = process.env }) {
  const langMeta = detectLanguage(message, preferredLanguage);
  const chunks = retrieveRelevantChunks(kb, message, 6);
  const videos = retrieveRelevantVideos(kb, message, 3);
  const systemInstruction = buildSystemInstruction(langMeta, kb, chunks);

  let reply = null;
  let mode = 'local-rag';

  if (env.GEMINI_API_KEY) {
    try {
      const result = await callGemini(env.GEMINI_API_KEY, systemInstruction, message, history);
      reply = result.reply;
      mode = result.model;
    } catch (err) {
      console.warn('Gemini call failed, falling back:', err.message);
    }
  }

  if (!reply && env.OPENAI_API_KEY) {
    try {
      reply = await callOpenAI(env.OPENAI_API_KEY, systemInstruction, message, history);
      mode = 'openai-gpt-4o-mini';
    } catch (err) {
      console.warn('OpenAI call failed, falling back:', err.message);
    }
  }

  if (!reply) {
    reply = await buildFallbackReply(langMeta, kb, chunks, message);
    mode = 'local-multilingual-rag';
  }

  return {
    reply,
    mode,
    detectedLanguage: langMeta.code,
    languageName: langMeta.name,
    nativeName: langMeta.nativeName,
    bcp47: langMeta.bcp47,
    dir: langMeta.dir,
    videos,
    sources: chunks.map((c) => ({ title: c.title, url: c.url, category: c.category }))
  };
}

/**
 * Streaming variant of generateChatResponse for SSE responses.
 */
export async function streamChatResponse({ kb, message, preferredLanguage = 'auto', history = [], env = process.env, onDelta }) {
  const langMeta = detectLanguage(message, preferredLanguage);
  const chunks = retrieveRelevantChunks(kb, message, 6);
  const videos = retrieveRelevantVideos(kb, message, 3);
  const systemInstruction = buildSystemInstruction(langMeta, kb, chunks);

  let reply = null;
  let mode = 'local-rag';

  if (env.GEMINI_API_KEY) {
    try {
      const result = await streamGemini(env.GEMINI_API_KEY, systemInstruction, message, history, onDelta);
      reply = result.reply;
      mode = result.model;
    } catch (err) {
      console.warn('Gemini stream failed, falling back:', err.message);
    }
  }

  if (!reply) {
    const fallback = await generateChatResponse({ kb, message, preferredLanguage, history, env });
    onDelta?.(fallback.reply);
    return fallback;
  }

  return {
    reply,
    mode,
    detectedLanguage: langMeta.code,
    languageName: langMeta.name,
    nativeName: langMeta.nativeName,
    bcp47: langMeta.bcp47,
    dir: langMeta.dir,
    videos,
    sources: chunks.map((c) => ({ title: c.title, url: c.url, category: c.category }))
  };
}
