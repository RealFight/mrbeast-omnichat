import { YOUTUBE_CHANNELS } from '../config/platforms.js';

function decodeXmlEntities(text = '') {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

/**
 * Parses a YouTube Atom RSS XML feed into structured channel + video records.
 */
export function parseYouTubeRss(xmlText, channelMeta) {
  const feedTitleMatch = xmlText.match(/<feed[^>]*>[\s\S]*?<title>([^<]*)<\/title>/);
  const feedTitle = feedTitleMatch ? decodeXmlEntities(feedTitleMatch[1].trim()) : channelMeta.name;

  const entryBlocks = xmlText.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const videos = entryBlocks.map((block) => {
    const videoId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1]?.trim() || '';
    const title = decodeXmlEntities(block.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() || '');
    const published = block.match(/<published>([^<]+)<\/published>/)?.[1]?.trim() || '';
    const updated = block.match(/<updated>([^<]+)<\/updated>/)?.[1]?.trim() || '';
    const link =
      block.match(/<link[^>]+href="([^"]+)"/)?.[1]?.trim() ||
      (videoId ? `https://www.youtube.com/watch?v=${videoId}` : '');
    const description = decodeXmlEntities(
      block.match(/<media:description>([\s\S]*?)<\/media:description>/)?.[1]?.trim() || ''
    );
    const thumbnail = block.match(/<media:thumbnail[^>]+url="([^"]+)"/)?.[1]?.trim() || '';
    const views = block.match(/<media:statistics[^>]+views="(\d+)"/)?.[1] || null;

    return {
      videoId,
      title,
      url: link,
      publishedAt: published,
      updatedAt: updated,
      description: description.slice(0, 500),
      thumbnail,
      views: views ? Number(views) : null,
      channelId: channelMeta.id,
      channelName: feedTitle,
      channelLanguage: channelMeta.language
    };
  });

  return {
    ...channelMeta,
    liveTitle: feedTitle,
    latestPublishedAt: videos[0]?.publishedAt || null,
    videos
  };
}

/**
 * Optionally enriches channel records with exact subscriber/view counts via YouTube Data API v3.
 */
async function enrichWithYouTubeApi(channels, apiKey) {
  if (!apiKey) return { usedApi: false, statsById: {} };

  const ids = channels.map((c) => c.id).join(',');
  const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${encodeURIComponent(ids)}&key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) {
      return { usedApi: false, error: `YouTube Data API returned HTTP ${res.status}`, statsById: {} };
    }
    const json = await res.json();
    const statsById = {};
    for (const item of json.items || []) {
      statsById[item.id] = {
        subscriberCount: item.statistics?.subscriberCount ? Number(item.statistics.subscriberCount) : null,
        viewCount: item.statistics?.viewCount ? Number(item.statistics.viewCount) : null,
        videoCount: item.statistics?.videoCount ? Number(item.statistics.videoCount) : null,
        country: item.snippet?.country || null,
        customUrl: item.snippet?.customUrl || null
      };
    }
    return { usedApi: true, statsById };
  } catch (err) {
    return { usedApi: false, error: err.message, statsById: {} };
  }
}

/**
 * Fetches all 17 verified MrBeast YouTube channels (RSS live + optional YouTube Data API v3).
 */
export async function collectYouTubeData(youtubeApiKey = process.env.YOUTUBE_API_KEY) {
  const results = [];
  const batchSize = 6;

  for (let i = 0; i < YOUTUBE_CHANNELS.length; i += batchSize) {
    const batch = YOUTUBE_CHANNELS.slice(i, i + batchSize);
    const settled = await Promise.allSettled(
      batch.map(async (channel) => {
        const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channel.id}`;
        const res = await fetch(rssUrl, { signal: AbortSignal.timeout(10000) });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} for ${channel.name}`);
        }
        const xml = await res.text();
        return parseYouTubeRss(xml, channel);
      })
    );

    settled.forEach((outcome, idx) => {
      const channel = batch[idx];
      if (outcome.status === 'fulfilled') {
        results.push({ ...outcome.value, syncState: 'live-rss' });
      } else {
        const isConsolidated = channel.status === 'consolidated-multi-audio';
        results.push({
          ...channel,
          liveTitle: channel.name,
          latestPublishedAt: null,
          videos: [],
          syncState: isConsolidated ? 'consolidated' : 'error',
          syncError: outcome.reason?.message || 'RSS fetch failed'
        });
      }
    });
  }

  const enrichment = await enrichWithYouTubeApi(YOUTUBE_CHANNELS, youtubeApiKey);
  if (enrichment.usedApi) {
    for (const ch of results) {
      if (enrichment.statsById[ch.id]) {
        ch.statistics = enrichment.statsById[ch.id];
        ch.syncState = 'live-api-and-rss';
      }
    }
  }

  return {
    platform: 'YouTube',
    status: enrichment.usedApi ? 'live-api-and-rss' : 'live-rss',
    apiEnrichmentError: enrichment.error || null,
    totalChannels: results.length,
    syncedChannels: results.filter((c) => c.syncState === 'live-rss' || c.syncState === 'live-api-and-rss').length,
    consolidatedChannels: results.filter((c) => c.syncState === 'consolidated').length,
    totalVideosCollected: results.reduce((sum, c) => sum + c.videos.length, 0),
    channels: results
  };
}
