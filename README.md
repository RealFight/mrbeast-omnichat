# Mr. Beast Bot

A full-stack multilingual web application and omnichannel data collector for **MrBeast (Jimmy Donaldson)** across YouTube (17 official channels including localized language channels + multi-audio tracks), Instagram, X/Twitter, Facebook, Threads, Twitch, and Wikipedia/Wikidata.

## Features

- **Landing Homepage + Dual Sign-In Portal**:
  - **User Role**: Free tier with **5 chats/day** limit; crossing the daily limit triggers a Same-Day Continuation Pass (`$2.99`) or Creator upgrade (`$25/month`) paywall.
  - **Creator Role (`$25/month` Subscription)**: Includes **50 chats/day**, Creator tools, and optional Same-Day Boost (`$2.99`) if daily limit is crossed.
  - Supports **Stripe Checkout** (`STRIPE_SECRET_KEY`) and clearly labeled **Sandbox Checkout** when Stripe keys are not set.
- **Mr. Beast Bot Multi-Color Logo System**:
  - Matching vector Beast + Lightning logos in 4 color variants (`Cyan`, `Pink`, `Gold`, `Emerald`) plus custom upload.

- **Verified Omnichannel Registry (`src/config/platforms.js`)**:
  - **17 Verified YouTube Channels** (cross-checked with Wikidata `Q57618112` and live RSS):
    - Core English: `MrBeast`, `MrBeast 2`, `MrBeast Gaming`, `Beast Animations`, `Beast Philanthropy`, `Beast Reacts`
    - Official Language Channels: `MrBeast en Español`, `Beast Reacts en Español`, `MrBeast Gaming en Español`, `MrBeast Brasil`, `MrBeast Gaming Brasil`, `Beast Reacts em Português`, `MrBeast हिन्दी`, `MrBeast en Français`, `MrBeast На Русском`, `MrBeast Gaming На Русском`, `Beast Reacts На Русском`
  - **Verified Social Platforms**: Instagram (`@mrbeast`), X/Twitter (`@MrBeast`), Facebook (`MrBeast6000`), Threads (`@mrbeast`), Twitch (`mrbeast6000`), plus official ventures (`Feastables`, `Beast Philanthropy`, `MrBeast Store`, `Team Trees`, `Team Seas`).
- **Live Data Collector (`src/collector/`)**:
  - Fetches live videos across all 17 YouTube RSS feeds out of the box (no API key required).
  - Fetches live biography and verified cross-platform IDs from Wikipedia REST API & Wikidata API.
  - Supports optional official API enrichment via `.env`: `YOUTUBE_API_KEY`, `X_BEARER_TOKEN`, `META_ACCESS_TOKEN`.
- **Universal Multilingual Chat & Voice (`src/nlp/`, `public/`)**:
  - Automatically detects the user's language (or lets them pick one) and responds in that exact same language.
  - Supports **Voice Input** (Speech-to-Text) and **Auto-Speak Replies** (Text-to-Speech) via the browser Web Speech API matched to the reply's BCP-47 language tag.
  - Works out of the box with Local Multilingual RAG + optional `GEMINI_API_KEY` or `OPENAI_API_KEY` for natural AI conversation in every language.

## Quick Start

```bash
cd mrbeast-omnichat
cp .env.example .env   # Optional: add GEMINI_API_KEY / social API tokens
npm run sync           # Collect live YouTube & Wikipedia/Wikidata data
npm test               # Run automated test suite
npm start              # Start server at http://localhost:3000
```
