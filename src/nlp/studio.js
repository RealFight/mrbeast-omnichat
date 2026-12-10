import { callGemini } from './chatbot.js';
import { getLanguageMeta } from './language.js';

function collectTopChannelTitles(kb, maxTitles = 40) {
  const titles = [];
  for (const ch of kb.youtube?.channels || []) {
    if (ch.category !== 'core') continue;
    for (const v of (ch.videos || []).slice(0, 8)) {
      if (v.title) titles.push(`[${ch.name}] ${v.title}`);
    }
  }
  return titles.slice(0, maxTitles);
}

/**
 * Creator Studio: Analyzes MrBeast's synced video titles and generates viral titles & hooks for a creator's niche.
 */
export async function generateCreatorTitleAnalysis({ kb, niche, language = 'en', env = process.env }) {
  const cleanNiche = String(niche || '').trim();
  if (!cleanNiche) throw new Error('Please enter your video topic or niche.');

  const langMeta = getLanguageMeta(language === 'auto' ? 'en' : language);
  const sampleTitles = collectTopChannelTitles(kb, 36);

  if (env.GEMINI_API_KEY) {
    try {
      const sys = [
        'You are a YouTube Creator Strategy Assistant inside Mr. Beast Bot.',
        `Respond exclusively in ${langMeta.name} (${langMeta.nativeName}).`,
        'Analyze the real synced MrBeast titles provided and output: (1) 3 viral title formulas MrBeast uses, (2) 5 high-CTR custom title ideas tailored to the creator niche, and (3) a 10-second opening video hook script.'
      ].join('\n');
      const prompt = `Creator Niche / Idea: "${cleanNiche}"\n\nReal Synced MrBeast Titles:\n${sampleTitles.join('\n')}`;
      const { reply, model } = await callGemini(env.GEMINI_API_KEY, sys, prompt, [], { maxOutputTokens: 1000 });
      return { analysis: reply, mode: model, sampleCount: sampleTitles.length };
    } catch {
      // Fallback below
    }
  }

  return {
    mode: 'local-studio',
    sampleCount: sampleTitles.length,
    analysis: [
      `### MrBeast Title Patterns (Analyzed from ${sampleTitles.length} synced videos)`,
      '1. **Extreme Stakes + Numbers:** `$1 vs $100,000...`, `100 People Compete For...`, `Survive 100 Days...`',
      '2. **Immediate Visual Contrast:** Short, under-55-character hooks with clear visual proof.',
      '3. **Curiosity + Countdown:** Time/elimination pressure that makes clicking feel urgent.',
      '',
      `### 5 Title Ideas for "${cleanNiche}"`,
      `- I Tested $1 vs $10,000 ${cleanNiche}`,
      `- 100 Days Trying ${cleanNiche} (Extreme Challenge)`,
      `- Last Person To Leave ${cleanNiche} Wins!`,
      `- I Built The World's Craziest ${cleanNiche}`,
      `- 24 Hours Mastering ${cleanNiche} With Zero Budget`
    ].join('\n')
  };
}

/**
 * Creator Studio: Localizes a video title, description, and opening hook into multiple MrBeast target languages.
 */
export async function localizeCreatorContent({ title, description = '', targetLanguages = ['es', 'pt', 'hi', 'fr', 'ar'], env = process.env }) {
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) throw new Error('Please enter a video title to localize.');

  const langs = (Array.isArray(targetLanguages) ? targetLanguages : ['es', 'pt', 'hi', 'fr', 'ar'])
    .slice(0, 8)
    .map((code) => getLanguageMeta(code));

  if (env.GEMINI_API_KEY) {
    try {
      const sys = [
        'You are a YouTube multi-language localization expert for MrBeast-style creators.',
        'Translate and culturally adapt the video title and description for each requested language so it feels native and punchy (not literal robotic translation).',
        'Return ONLY valid JSON with key "localizations" as an array of { "code": string, "languageName": string, "title": string, "description": string, "hook": string }.'
      ].join('\n');
      const prompt = `Original Title: ${cleanTitle}\nOriginal Description: ${description || 'N/A'}\nTarget Languages: ${langs.map((l) => `${l.code} (${l.name})`).join(', ')}`;
      const { reply, model } = await callGemini(env.GEMINI_API_KEY, sys, prompt, [], { maxOutputTokens: 1200, temperature: 0.3 });
      const jsonMatch = reply.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed.localizations)) {
          return { mode: model, localizations: parsed.localizations };
        }
      }
    } catch {
      // Fallback below
    }
  }

  // Zero-key MyMemory fallback
  const localizations = await Promise.all(
    langs.map(async (lang) => {
      let translatedTitle = cleanTitle;
      let translatedDesc = description;
      if (lang.code !== 'en') {
        try {
          const r = await fetch(
            `https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanTitle)}&langpair=en|${encodeURIComponent(lang.code)}`,
            { signal: AbortSignal.timeout(5000) }
          );
          const j = await r.json();
          if (j?.responseData?.translatedText && !j.responseData.translatedText.includes('MYMEMORY')) {
            translatedTitle = j.responseData.translatedText;
          }
        } catch {
          // Keep original
        }
      }
      return {
        code: lang.code,
        languageName: `${lang.name} (${lang.nativeName})`,
        title: translatedTitle,
        description: translatedDesc || 'Localized for international YouTube multi-language audio tracks.',
        hook: ''
      };
    })
  );

  return { mode: 'translation-fallback', localizations };
}

/**
 * Interactive Beast Trivia generator grounded in the synced Knowledge Base.
 */
export async function generateTriviaQuestion({ kb, language = 'en', env = process.env }) {
  const langMeta = getLanguageMeta(language === 'auto' ? 'en' : language);
  const coreChannels = (kb.youtube?.channels || []).filter((c) => c.category === 'core');
  const mainCh = coreChannels[0];
  const latestVideo = mainCh?.videos?.[0]?.title || 'a MrBeast main-channel challenge';

  const contextLines = [
    `Total verified YouTube channels: ${kb.youtube?.totalChannels || 17}`,
    mainCh?.statistics?.subscriberCount ? `Main @MrBeast subscribers: ${mainCh.statistics.subscriberCount}` : '',
    `Latest main-channel video: ${latestVideo}`,
    `Ventures: ${(kb.ventures || []).map((v) => `${v.name}: ${v.summary}`).join(' | ')}`,
    `Language channels: ${(kb.youtube?.channels || []).filter((c) => c.category === 'language').map((c) => c.name).join(', ')}`
  ].filter(Boolean).join('\n');

  if (env.GEMINI_API_KEY) {
    try {
      const sys = [
        'You are a fun quiz host for Mr. Beast Bot.',
        `Write the question, 4 options, and explanation exclusively in ${langMeta.name} (${langMeta.nativeName}).`,
        'Return ONLY valid JSON: { "question": string, "options": [string, string, string, string], "correctIndex": number (0-3), "explanation": string }.'
      ].join('\n');
      const { reply, model } = await callGemini(env.GEMINI_API_KEY, sys, `Create one verified multiple-choice trivia question using ONLY these facts:\n${contextLines}`, [], { maxOutputTokens: 500, temperature: 0.7 });
      const jsonMatch = reply.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const q = JSON.parse(jsonMatch[0]);
        if (q.question && Array.isArray(q.options) && q.options.length === 4 && typeof q.correctIndex === 'number') {
          return { ...q, mode: model, language: langMeta.code };
        }
      }
    } catch {
      // Fallback below
    }
  }

  const bank = [
    {
      question: 'How many verified official MrBeast YouTube channels are tracked in Mr. Beast Bot?',
      options: ['5 channels', '17 channels', '2 channels', '50 channels'],
      correctIndex: 1,
      explanation: 'Mr. Beast Bot tracks 17 verified YouTube channels across English core and localized Spanish, Portuguese, Hindi, French, and Russian channels.'
    },
    {
      question: 'Which environmental fundraiser co-founded by MrBeast and Mark Rober raised over $30M to remove ocean trash?',
      options: ['Team Seas', 'Beast Burger', 'Feastables', 'Beast Gaming'],
      correctIndex: 0,
      explanation: 'Team Seas (2021) raised over $30M to remove 30M+ pounds of ocean and river trash.'
    },
    {
      question: 'What is the name of MrBeast’s chocolate and snack consumer brand?',
      options: ['Beast Philanthropy', 'Feastables', 'Team Trees', 'Beast Reacts'],
      correctIndex: 1,
      explanation: 'Feastables is MrBeast’s snack and chocolate brand founded in 2022.'
    }
  ];
  const pick = bank[Math.floor(Math.random() * bank.length)];
  return { ...pick, mode: 'local-trivia', language: langMeta.code };
}
