/**
 * Multilingual keyword expansion so non-English queries reliably match
 * MrBeast channels, platforms, videos, and ventures in the Knowledge Base.
 */
const CROSS_LINGUAL_EXPANSIONS = [
  { pattern: /यूट्यूब|चैनल|वीडियो|हिंदी|हिन्दी|कैसे|कौन|कितने|नया/i, extra: ['youtube', 'channel', 'channels', 'video', 'hindi', 'latest'] },
  { pattern: /इंस्टाग्राम|ट्विटर|फेसबुक|टिकटॉक|सोशल|अकाउंट/i, extra: ['instagram', 'twitter', 'facebook', 'tiktok', 'social', 'verified', 'accounts'] },
  { pattern: /चैरिटी|दान|परोपकार|फीस्टेबल्स|चॉकलेट/i, extra: ['philanthropy', 'charity', 'feastables', 'teamtrees', 'teamseas'] },
  { pattern: /canal|canales|vídeo|videos|último|idioma|idiomas|español|redes|cuenta|cuentas/i, extra: ['youtube', 'channel', 'channels', 'video', 'spanish', 'language', 'social', 'accounts'] },
  { pattern: /canais|português|brasil|último|contas|redes/i, extra: ['youtube', 'channel', 'channels', 'portuguese', 'brasil', 'social', 'accounts'] },
  { pattern: /chaîne|chaines|vidéo|français|réseaux|compte/i, extra: ['youtube', 'channel', 'channels', 'french', 'social', 'accounts'] },
  { pattern: /يوتيوب|قناة|قنوات|فيديو|انستغرام|تويتر|فيسبوك|تيك توك|حساب|حسابات|لغات/i, extra: ['youtube', 'channel', 'channels', 'video', 'instagram', 'twitter', 'facebook', 'tiktok', 'language', 'accounts'] },
  { pattern: /ютуб|канал|каналы|видео|инстаграм|твиттер|фейсбук|язык|русском/i, extra: ['youtube', 'channel', 'channels', 'video', 'russian', 'social', 'accounts'] },
  { pattern: /チャンネル|ユーチューブ|動画|インスタ|ツイッター|言語/i, extra: ['youtube', 'channel', 'channels', 'video', 'language', 'social', 'accounts'] },
  { pattern: /유튜브|채널|영상|인스타|트위터|언어/i, extra: ['youtube', 'channel', 'channels', 'video', 'language', 'social', 'accounts'] },
  { pattern: /频道|视频|油管|账号|语言|社交/i, extra: ['youtube', 'channel', 'channels', 'video', 'language', 'social', 'accounts'] }
];

function extractSearchTerms(query) {
  const normalized = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s@]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const expanded = new Set(normalized);
  for (const rule of CROSS_LINGUAL_EXPANSIONS) {
    if (rule.pattern.test(query)) {
      rule.extra.forEach((term) => expanded.add(term));
    }
  }
  return Array.from(expanded);
}

/**
 * Builds searchable Knowledge Base chunks from collected MrBeast data.
 */
export function buildKnowledgeChunks(kb) {
  const chunks = [];

  if (kb.wiki?.biography) {
    chunks.push({
      id: 'wiki-bio',
      category: 'biography',
      title: 'MrBeast Biography & Overview',
      url: kb.wiki.biography.sourceUrl,
      text: `${kb.subject?.name || 'MrBeast'}: ${kb.wiki.biography.extract}`,
      keywords: 'mrbeast jimmy donaldson biography who age born career youtuber philanthropist'
    });
  }

  // Verified social accounts chunk + individual chunks
  const allAccountsSummary = [
    'YouTube: @MrBeast (Main + 16 official channels)',
    ...(kb.socialPlatforms || []).map((p) => `${p.platform}: ${p.handle} (${p.url})`)
  ].join(' | ');

  chunks.push({
    id: 'social-directory',
    category: 'social',
    title: 'All Verified MrBeast Social Media Platforms',
    url: 'https://www.youtube.com/@MrBeast',
    text: `Verified official MrBeast accounts across all platforms: ${allAccountsSummary}.`,
    keywords: 'all platforms social media verified official accounts instagram twitter x facebook tiktok threads twitch youtube'
  });

  for (const p of kb.socialPlatforms || []) {
    const postSummary = (p.posts || [])
      .slice(0, 3)
      .map((post) => `- ${post.text?.slice(0, 120)} (${post.createdAt || ''})`)
      .join('\n');
    chunks.push({
      id: `social-${p.platform.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      category: 'social',
      title: `MrBeast on ${p.platform} (${p.handle})`,
      url: p.url,
      text: `Platform: ${p.platform}\nHandle: ${p.handle}\nURL: ${p.url}\nVerified: ${p.verified}\nSync State: ${p.syncState}\nDescription: ${p.description}${p.metrics ? `\nMetrics: ${JSON.stringify(p.metrics)}` : ''}${postSummary ? `\nRecent Posts:\n${postSummary}` : ''}`,
      keywords: `${p.platform} ${p.handle} social account verified ${p.description}`
    });
  }

  // YouTube channels overview chunk
  const coreChannels = (kb.youtube?.channels || []).filter((c) => c.category === 'core');
  const langChannels = (kb.youtube?.channels || []).filter((c) => c.category === 'language');

  chunks.push({
    id: 'yt-channels-overview',
    category: 'youtube',
    title: `All ${kb.youtube?.totalChannels || 17} Official MrBeast YouTube Channels`,
    url: 'https://www.youtube.com/@MrBeast',
    text: [
      `MrBeast operates ${kb.youtube?.totalChannels || 17} verified YouTube channels:`,
      `Core channels (${coreChannels.length}): ${coreChannels.map((c) => `${c.liveTitle || c.name} (${c.handle})`).join(', ')}.`,
      `Language-specific channels (${langChannels.length}): ${langChannels.map((c) => `${c.liveTitle || c.name} [${c.languageName}]`).join(', ')}.`,
      `Note: Newer dubbed content (Spanish, Hindi, Arabic, Portuguese, French, Japanese, Korean, German, Indonesian, Russian, etc.) is delivered via YouTube's multi-language audio tracks directly on @MrBeast.`
    ].join(' '),
    keywords: 'youtube channels list all language channels multi audio dubbed spanish hindi portuguese french russian arabic'
  });

  // Individual channels + latest videos
  for (const ch of kb.youtube?.channels || []) {
    const latestVideos = (ch.videos || []).slice(0, 5);
    const videoLines = latestVideos
      .map((v) => `• ${v.title} (${v.publishedAt?.slice(0, 10) || 'n/a'}) -> ${v.url}`)
      .join('\n');

    chunks.push({
      id: `yt-ch-${ch.id}`,
      category: 'youtube-channel',
      title: `${ch.liveTitle || ch.name} (${ch.handle})`,
      url: ch.url,
      text: [
        `Channel: ${ch.liveTitle || ch.name} (${ch.handle})`,
        `Language: ${ch.languageName}`,
        `Status: ${ch.status}`,
        `URL: ${ch.url}`,
        ch.statistics ? `Subscribers: ${ch.statistics.subscriberCount}, Total Views: ${ch.statistics.viewCount}, Videos: ${ch.statistics.videoCount}` : null,
        `Notes: ${ch.notes}`,
        latestVideos.length ? `Latest Videos:\n${videoLines}` : 'No RSS videos currently cached.'
      ]
        .filter(Boolean)
        .join('\n'),
      keywords: `youtube channel ${ch.name} ${ch.liveTitle} ${ch.handle} ${ch.languageName} ${ch.language} ${ch.category} ${latestVideos.map((v) => v.title).join(' ')}`
    });
  }

  // Ventures
  for (const v of kb.ventures || []) {
    chunks.push({
      id: `venture-${v.name.toLowerCase().replace(/\s+/g, '-')}`,
      category: 'ventures',
      title: `${v.name} (${v.category})`,
      url: v.url,
      text: `${v.name} (${v.category}): ${v.summary} Official site: ${v.url}`,
      keywords: `${v.name} ${v.category} business brand charity ${v.summary}`
    });
  }

  return chunks;
}

/**
 * Retrieves the top-K most relevant knowledge chunks for a user query.
 */
export function retrieveRelevantChunks(kb, query, topK = 6) {
  const chunks = buildKnowledgeChunks(kb);
  const terms = extractSearchTerms(query);

  const scored = chunks.map((chunk) => {
    const haystack = `${chunk.title} ${chunk.keywords} ${chunk.text}`.toLowerCase();
    let score = 0;

    for (const term of terms) {
      if (haystack.includes(term)) {
        score += term.length >= 5 ? 3 : 1.5;
      }
    }

    // Boost core overview chunks slightly when query is broad
    if (chunk.id === 'social-directory' || chunk.id === 'yt-channels-overview' || chunk.id === 'wiki-bio') {
      score += 0.5;
    }

    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const selected = scored.filter((s) => s.score > 0.5).slice(0, topK).map((s) => s.chunk);
  if (selected.length === 0) {
    return chunks.filter((c) => ['wiki-bio', 'social-directory', 'yt-channels-overview'].includes(c.id));
  }
  return selected;
}

/**
 * Retrieves relevant YouTube video cards matching the query (or latest main-channel videos as fallback).
 */
export function retrieveRelevantVideos(kb, query, maxVideos = 3) {
  const terms = extractSearchTerms(query);
  const allVideos = [];

  for (const ch of kb.youtube?.channels || []) {
    for (const v of ch.videos || []) {
      if (!v.videoId || !v.title) continue;
      allVideos.push({
        videoId: v.videoId,
        title: v.title,
        url: v.url,
        thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        publishedAt: v.publishedAt || '',
        channelName: ch.liveTitle || ch.name,
        channelHandle: ch.handle,
        category: ch.category,
        language: ch.language
      });
    }
  }

  if (allVideos.length === 0) return [];

  const scored = allVideos.map((v) => {
    const hay = `${v.title} ${v.channelName} ${v.channelHandle} ${v.language}`.toLowerCase();
    let score = 0;
    for (const t of terms) {
      if (hay.includes(t)) score += t.length >= 4 ? 3 : 1;
    }
    if (v.category === 'core') score += 0.25;
    return { video: v, score };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.video.publishedAt || '').localeCompare(a.video.publishedAt || '');
  });

  const matched = scored.filter((s) => s.score > 1).slice(0, maxVideos).map((s) => s.video);
  if (matched.length > 0) return matched;

  // Fallback to newest videos on core channels if query asks about videos/channels generally
  if (/video|latest|new|watch|youtube|चैनल|वीडियो|vídeo|vidéo|فيديو|動画|영상|视频/i.test(query)) {
    return allVideos
      .filter((v) => v.category === 'core')
      .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''))
      .slice(0, maxVideos);
  }
  return [];
}
