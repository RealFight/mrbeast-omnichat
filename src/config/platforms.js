/**
 * Verified official MrBeast (Jimmy Donaldson) accounts and YouTube channels.
 * Channel IDs and handles cross-verified against Wikidata (Q57618112) and live YouTube RSS feeds.
 */

export const YOUTUBE_CHANNELS = [
  // Core English Channels
  {
    id: 'UCX6OQ3DkcsbYNE6H8uQQuVA',
    name: 'MrBeast',
    handle: '@MrBeast',
    language: 'en',
    languageName: 'English (Primary + Multi-Language Audio Tracks)',
    category: 'core',
    status: 'active',
    url: 'https://www.youtube.com/@MrBeast',
    notes: 'Main channel; hosts native YouTube multi-language audio tracks (Spanish, Hindi, Arabic, Portuguese, French, Japanese, Korean, German, Indonesian, Russian, etc.).'
  },
  {
    id: 'UC4-79UOlP48-QNGgCko5p2g',
    name: 'MrBeast 2',
    handle: '@MrBeast2',
    language: 'en',
    languageName: 'English',
    category: 'core',
    status: 'active',
    url: 'https://www.youtube.com/@MrBeast2',
    notes: 'Secondary channel for Shorts, bonus challenges, and extra clips.'
  },
  {
    id: 'UCIPPMRA040LQr5QPyJEbmXA',
    name: 'MrBeast Gaming',
    handle: '@MrBeastGaming',
    language: 'en',
    languageName: 'English',
    category: 'core',
    status: 'active',
    url: 'https://www.youtube.com/@MrBeastGaming',
    notes: 'Dedicated gaming challenges and events (Minecraft, Fortnite, custom games).'
  },
  {
    id: 'UCZzvDDvaYti8Dd8bLEiSoyQ',
    name: 'Beast Animations',
    handle: '@BeastAnimations',
    language: 'en',
    languageName: 'English',
    category: 'core',
    status: 'active',
    url: 'https://www.youtube.com/channel/UCZzvDDvaYti8Dd8bLEiSoyQ',
    notes: 'Animated shorts and MrBeast animated stories.'
  },
  {
    id: 'UCAiLfjNXkNv24uhpzUgPa6A',
    name: 'Beast Philanthropy',
    handle: '@BeastPhilanthropy',
    language: 'en',
    languageName: 'English',
    category: 'core',
    status: 'active',
    url: 'https://www.youtube.com/@BeastPhilanthropy',
    notes: '100% charitable initiatives, food pantries, clean water wells, and global aid.'
  },
  {
    id: 'UCUaT_39o1x6qWjz7K2pWcgw',
    name: 'Beast Reacts',
    handle: '@BeastReacts',
    language: 'en',
    languageName: 'English',
    category: 'core',
    status: 'archived-legacy',
    url: 'https://www.youtube.com/@BeastReacts',
    notes: 'Reaction videos channel (formerly BeastHacks).'
  },

  // Official Language-Specific Channels
  {
    id: 'UCNAhW2oJvy_FUU082pEDspA',
    name: 'MrBeast en Español',
    handle: '@MrBeastEspanol',
    language: 'es',
    languageName: 'Spanish (Español)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UCNAhW2oJvy_FUU082pEDspA',
    notes: 'Official Spanish dubbed channel; newer Spanish dubs publish as audio tracks on @MrBeast.'
  },
  {
    id: 'UCL6Xc5xuRECnWbGBOKG9APA',
    name: 'Beast Reacts en Español',
    handle: '@BeastReactsenEspanol',
    language: 'es',
    languageName: 'Spanish (Español)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UCL6Xc5xuRECnWbGBOKG9APA',
    notes: 'Official Spanish dubbed Beast Reacts channel.'
  },
  {
    id: 'UCfNGT03h99S3zLbyUD9FMuQ',
    name: 'MrBeast Gaming en Español',
    handle: '@MrBeastGamingenEspanol',
    language: 'es',
    languageName: 'Spanish (Español)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UCfNGT03h99S3zLbyUD9FMuQ',
    notes: 'Official Spanish dubbed MrBeast Gaming channel.'
  },
  {
    id: 'UCggERuskO1F6XKwor-Pvkww',
    name: 'MrBeast Brasil',
    handle: '@MrBeastBrasil',
    language: 'pt',
    languageName: 'Portuguese (Português)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UCggERuskO1F6XKwor-Pvkww',
    notes: 'Official Brazilian Portuguese dubbed channel; newer dubs publish as audio tracks on @MrBeast.'
  },
  {
    id: 'UCpPJaHR_s3qYSCzry78G7lg',
    name: 'MrBeast Gaming Brasil',
    handle: '@MrBeastGamingBrasil',
    language: 'pt',
    languageName: 'Portuguese (Português)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UCpPJaHR_s3qYSCzry78G7lg',
    notes: 'Official Brazilian Portuguese dubbed MrBeast Gaming channel.'
  },
  {
    id: 'UCneluyh2H6gU7v8gU8El-Cg',
    name: 'Beast Reacts em Português',
    handle: '@BeastReactsemPortugues',
    language: 'pt',
    languageName: 'Portuguese (Português)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UCneluyh2H6gU7v8gU8El-Cg',
    notes: 'Official Portuguese dubbed Beast Reacts channel.'
  },
  {
    id: 'UCDifkiOICEJ-hiVAvCQlpNA',
    name: 'MrBeast हिन्दी',
    handle: '@MrBeastHindi',
    language: 'hi',
    languageName: 'Hindi (हिन्दी)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UCDifkiOICEJ-hiVAvCQlpNA',
    notes: 'Official Hindi dubbed channel; newer Hindi dubs publish directly as audio tracks on @MrBeast.'
  },
  {
    id: 'UCbf2Ozi4BF34AY3t3rHj9IA',
    name: 'MrBeast en Français',
    handle: '@MrBeastenFrancais',
    language: 'fr',
    languageName: 'French (Français)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UCbf2Ozi4BF34AY3t3rHj9IA',
    notes: 'Official French dubbed channel; newer French dubs publish as audio tracks on @MrBeast.'
  },
  {
    id: 'UCluBATXIP9doWvougjUVUGQ',
    name: 'MrBeast На Русском',
    handle: '@MrBeastNaRusskom',
    language: 'ru',
    languageName: 'Russian (Русский)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UCluBATXIP9doWvougjUVUGQ',
    notes: 'Official Russian dubbed channel.'
  },
  {
    id: 'UC1lZ05QnM1R09HiwNMLDdnw',
    name: 'MrBeast Gaming На Русском',
    handle: '@MrBeastGamingNaRusskom',
    language: 'ru',
    languageName: 'Russian (Русский)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UC1lZ05QnM1R09HiwNMLDdnw',
    notes: 'Official Russian dubbed MrBeast Gaming channel.'
  },
  {
    id: 'UCLAVIBJWb6geGRSvWsZ_ang',
    name: 'Beast Reacts На Русском',
    handle: '@BeastReactsNaRusskom',
    language: 'ru',
    languageName: 'Russian (Русский)',
    category: 'language',
    status: 'consolidated-multi-audio',
    url: 'https://www.youtube.com/channel/UCLAVIBJWb6geGRSvWsZ_ang',
    notes: 'Official Russian dubbed Beast Reacts channel.'
  }
];

export const VERIFIED_SOCIAL_ACCOUNTS = [
  {
    platform: 'YouTube',
    handle: '@MrBeast (+16 official channels)',
    url: 'https://www.youtube.com/@MrBeast',
    verified: true,
    wikidataProperty: 'P2397',
    collectorType: 'live-rss-and-api',
    description: 'Primary video network (Main, MrBeast 2, Gaming, Philanthropy, Animations, Reacts, and Spanish/Portuguese/Hindi/French/Russian dubbed channels + multi-audio tracks).'
  },
  {
    platform: 'Instagram',
    handle: '@mrbeast',
    url: 'https://www.instagram.com/mrbeast/',
    verified: true,
    wikidataProperty: 'P2003',
    collectorType: 'meta-graph-api',
    description: 'Official verified Instagram account for giveaways, behind-the-scenes photos, Reels, and Feastables announcements.'
  },
  {
    platform: 'X (Twitter)',
    handle: '@MrBeast',
    url: 'https://x.com/MrBeast',
    verified: true,
    wikidataProperty: 'P2002',
    collectorType: 'x-api-v2',
    description: 'Official verified X/Twitter account for viral announcements, video updates, philanthropy stats, and community giveaways.'
  },
  {
    platform: 'Facebook',
    handle: 'MrBeast (MrBeast6000)',
    url: 'https://www.facebook.com/MrBeast6000/',
    verified: true,
    wikidataProperty: 'P2013',
    collectorType: 'meta-graph-api',
    description: 'Official verified Facebook Page sharing main videos, Reels, and community updates.'
  },
  {
    platform: 'Threads',
    handle: '@mrbeast',
    url: 'https://www.threads.net/@mrbeast',
    verified: true,
    wikidataProperty: 'linked-to-P2003',
    collectorType: 'meta-threads-api',
    description: 'Official Threads account linked to @mrbeast Instagram.'
  },
  {
    platform: 'Twitch',
    handle: 'mrbeast6000',
    url: 'https://www.twitch.tv/mrbeast6000',
    verified: true,
    wikidataProperty: 'P5797',
    collectorType: 'twitch-reference',
    description: 'Official Twitch channel (legacy live-streaming & charity events).'
  }
];

export const OFFICIAL_VENTURES = [
  {
    name: 'Feastables',
    url: 'https://feastables.com',
    category: 'Consumer Brand',
    summary: 'MrBeast chocolate and snack brand founded by Jimmy Donaldson in 2022.'
  },
  {
    name: 'Beast Philanthropy',
    url: 'https://www.beastphilanthropy.org',
    category: 'Non-Profit / Charity',
    summary: '501(c)(3) charitable organization operating food pantries, clean water projects, medical aid, and disaster relief.'
  },
  {
    name: 'MrBeast Store',
    url: 'https://mrbeast.store',
    category: 'Official Merchandise',
    summary: 'Official merchandise storefront for MrBeast apparel and collectibles.'
  },
  {
    name: 'Team Trees',
    url: 'https://teamtrees.org',
    category: 'Environmental Initiative',
    summary: '2019 fundraiser co-founded with Mark Rober that raised over $20M to plant 20M+ trees with the Arbor Day Foundation.'
  },
  {
    name: 'Team Seas',
    url: 'https://teamseas.org',
    category: 'Environmental Initiative',
    summary: '2021 fundraiser co-founded with Mark Rober that raised over $30M to remove 30M+ pounds of ocean and river trash.'
  }
];
