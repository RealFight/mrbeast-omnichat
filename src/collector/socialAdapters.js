import { VERIFIED_SOCIAL_ACCOUNTS } from '../config/platforms.js';

/**
 * Official API collectors for Instagram, X (Twitter), Facebook, Threads, and Twitch.
 * Uses documented official APIs when developer tokens are configured in .env;
 * otherwise preserves verified account metadata and reports credential status cleanly.
 */
export async function collectSocialPlatforms(env = process.env) {
  const platforms = [];

  for (const account of VERIFIED_SOCIAL_ACCOUNTS) {
    if (account.platform === 'YouTube') continue;

    if (account.platform === 'X (Twitter)') {
      if (env.X_BEARER_TOKEN) {
        const live = await fetchXProfileAndTweets(env.X_BEARER_TOKEN);
        platforms.push({ ...account, ...live });
      } else {
        platforms.push({
          ...account,
          syncState: 'credentials-required',
          note: 'Set X_BEARER_TOKEN in .env to fetch live @MrBeast tweets and follower counts via X API v2.',
          posts: []
        });
      }
      continue;
    }

    if (account.platform === 'Instagram') {
      if (env.META_ACCESS_TOKEN && env.IG_BUSINESS_ACCOUNT_ID) {
        const live = await fetchInstagramData(env.META_ACCESS_TOKEN, env.IG_BUSINESS_ACCOUNT_ID);
        platforms.push({ ...account, ...live });
      } else {
        platforms.push({
          ...account,
          syncState: 'credentials-required',
          note: 'Set META_ACCESS_TOKEN and IG_BUSINESS_ACCOUNT_ID in .env to sync via Meta Instagram Graph API.',
          posts: []
        });
      }
      continue;
    }

    if (account.platform === 'Facebook') {
      if (env.META_ACCESS_TOKEN && env.FB_PAGE_ID) {
        const live = await fetchFacebookData(env.META_ACCESS_TOKEN, env.FB_PAGE_ID);
        platforms.push({ ...account, ...live });
      } else {
        platforms.push({
          ...account,
          syncState: 'credentials-required',
          note: 'Set META_ACCESS_TOKEN and FB_PAGE_ID in .env to sync via Meta Facebook Graph API.',
          posts: []
        });
      }
      continue;
    }

    platforms.push({
      ...account,
      syncState: 'verified-directory',
      note: 'Verified official profile linked via Wikidata/Instagram.',
      posts: []
    });
  }

  return platforms;
}

async function fetchXProfileAndTweets(bearerToken) {
  try {
    const userRes = await fetch(
      'https://api.x.com/2/users/by/username/MrBeast?user.fields=public_metrics,description,verified',
      {
        headers: { Authorization: `Bearer ${bearerToken}` },
        signal: AbortSignal.timeout(10000)
      }
    );
    if (!userRes.ok) {
      return { syncState: 'api-error', note: `X API HTTP ${userRes.status}`, posts: [] };
    }
    const userJson = await userRes.json();
    const user = userJson.data;
    const tweetsRes = await fetch(
      `https://api.x.com/2/users/${user.id}/tweets?max_results=10&tweet.fields=created_at,public_metrics`,
      {
        headers: { Authorization: `Bearer ${bearerToken}` },
        signal: AbortSignal.timeout(10000)
      }
    );
    const tweetsJson = tweetsRes.ok ? await tweetsRes.json() : { data: [] };
    return {
      syncState: 'live-api',
      metrics: user.public_metrics || null,
      bio: user.description || null,
      posts: (tweetsJson.data || []).map((t) => ({
        id: t.id,
        text: t.text,
        createdAt: t.created_at,
        url: `https://x.com/MrBeast/status/${t.id}`,
        metrics: t.public_metrics
      }))
    };
  } catch (err) {
    return { syncState: 'api-error', note: err.message, posts: [] };
  }
}

async function fetchInstagramData(token, igAccountId) {
  try {
    const fields =
      'business_discovery.username(mrbeast){username,name,biography,followers_count,follows_count,media_count,media.limit(10){caption,permalink,timestamp,like_count,comments_count}}';
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(igAccountId)}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(token)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) {
      return { syncState: 'api-error', note: `Meta IG API HTTP ${res.status}`, posts: [] };
    }
    const json = await res.json();
    const bd = json.business_discovery;
    if (!bd) {
      return { syncState: 'api-error', note: 'business_discovery data missing for @mrbeast.', posts: [] };
    }
    return {
      syncState: 'live-api',
      bio: bd.biography || null,
      metrics: {
        followers: bd.followers_count || null,
        mediaCount: bd.media_count || null
      },
      posts: (bd.media?.data || []).map((m) => ({
        id: m.id,
        text: m.caption || '',
        createdAt: m.timestamp,
        url: m.permalink,
        likes: m.like_count ?? null,
        comments: m.comments_count ?? null
      }))
    };
  } catch (err) {
    return { syncState: 'api-error', note: err.message, posts: [] };
  }
}

async function fetchFacebookData(token, pageId) {
  try {
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}?fields=name,fan_count,followers_count,posts.limit(10){message,permalink_url,created_time}&access_token=${encodeURIComponent(token)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) {
      return { syncState: 'api-error', note: `Meta FB API HTTP ${res.status}`, posts: [] };
    }
    const json = await res.json();
    return {
      syncState: 'live-api',
      metrics: {
        followers: json.followers_count || json.fan_count || null
      },
      posts: (json.posts?.data || []).map((p) => ({
        id: p.id,
        text: p.message || '',
        createdAt: p.created_time,
        url: p.permalink_url
      }))
    };
  } catch (err) {
    return { syncState: 'api-error', note: err.message, posts: [] };
  }
}
