import { loadEnv } from '../config/env.js';
import { syncAll } from './index.js';

loadEnv();

console.log('Syncing MrBeast omnichannel knowledge base...');
const kb = await syncAll();
console.log(
  `Done! Synced ${kb.youtube.syncedChannels}/${kb.youtube.totalChannels} YouTube channels (${kb.youtube.totalVideosCollected} videos), Wikipedia/Wikidata (${kb.wiki.status}), and ${kb.socialPlatforms.length} social platform profiles.`
);
