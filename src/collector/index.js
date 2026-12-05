import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../config/env.js';
import { OFFICIAL_VENTURES, VERIFIED_SOCIAL_ACCOUNTS, YOUTUBE_CHANNELS } from '../config/platforms.js';
import { collectYouTubeData } from './youtube.js';
import { collectWikiAndWikidata } from './wikidata.js';
import { collectSocialPlatforms } from './socialAdapters.js';

export const KB_FILE_PATH = path.join(ROOT_DIR, 'data', 'mrbeast-kb.json');

/**
 * Returns baseline Knowledge Base structure before first live sync.
 */
export function createSeedKnowledgeBase() {
  return {
    lastSyncedAt: null,
    subject: {
      name: 'MrBeast (Jimmy Donaldson)',
      born: 'May 7, 1998',
      nationality: 'American',
      knownFor: 'High-production YouTube challenge & philanthropy videos, Feastables, Beast Philanthropy, Beast Games, Team Trees, Team Seas.'
    },
    youtube: {
      platform: 'YouTube',
      status: 'seed',
      totalChannels: YOUTUBE_CHANNELS.length,
      syncedChannels: 0,
      totalVideosCollected: 0,
      channels: YOUTUBE_CHANNELS.map((c) => ({ ...c, liveTitle: c.name, videos: [], syncState: 'not-synced' }))
    },
    socialPlatforms: VERIFIED_SOCIAL_ACCOUNTS.filter((p) => p.platform !== 'YouTube').map((p) => ({
      ...p,
      syncState: 'not-synced',
      posts: []
    })),
    wiki: {
      platform: 'Wikipedia & Wikidata',
      status: 'seed',
      biography: {
        title: 'MrBeast',
        description: 'American YouTuber and internet personality',
        extract:
          'Jimmy Donaldson (born May 7, 1998), better known as MrBeast, is an American YouTuber, media personality, and businessman known for his fast-paced, high-production challenge and philanthropy videos.',
        sourceUrl: 'https://en.wikipedia.org/wiki/MrBeast'
      },
      wikidataIds: { entityId: 'Q57618112' }
    },
    ventures: OFFICIAL_VENTURES
  };
}

export function loadKnowledgeBase() {
  if (!fs.existsSync(KB_FILE_PATH)) {
    return createSeedKnowledgeBase();
  }
  try {
    return JSON.parse(fs.readFileSync(KB_FILE_PATH, 'utf8'));
  } catch {
    return createSeedKnowledgeBase();
  }
}

export function saveKnowledgeBase(kb) {
  fs.mkdirSync(path.dirname(KB_FILE_PATH), { recursive: true });
  fs.writeFileSync(KB_FILE_PATH, JSON.stringify(kb, null, 2), 'utf8');
}

/**
 * Runs live data collection across YouTube (17 channels), Wikipedia/Wikidata, and configured social APIs.
 */
export async function syncAll() {
  const [youtube, wiki, socialPlatforms] = await Promise.all([
    collectYouTubeData(),
    collectWikiAndWikidata(),
    collectSocialPlatforms()
  ]);

  const kb = {
    lastSyncedAt: new Date().toISOString(),
    subject: {
      name: 'MrBeast (Jimmy Donaldson)',
      born: 'May 7, 1998',
      nationality: 'American',
      knownFor: 'Most-subscribed YouTube creator, high-stakes challenges, Beast Philanthropy, Feastables, Beast Games, Team Trees, Team Seas.'
    },
    youtube,
    socialPlatforms,
    wiki,
    ventures: OFFICIAL_VENTURES
  };

  saveKnowledgeBase(kb);
  return kb;
}
