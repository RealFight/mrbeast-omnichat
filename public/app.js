const DEFAULT_LOGO_PATH = '/assets/logo-beast-cyan.png';
const DEFAULT_BRAND_TITLE = 'Mr. Beast Bot';
const DEFAULT_THEME = 'light-sky';

const state = {
  kb: null,
  languages: [],
  channelFilter: 'all',
  history: [],
  currentThreadId: null,
  threads: [],
  recognition: null,
  isRecording: false,
  currentAudio: null,
  user: null,
  paymentMode: 'sandbox',
  googleClientId: null,
  pricing: null,
  selectedRole: 'user',
  authMode: 'register',
  triviaScore: 0,
  triviaStreak: 0,
  currentTrivia: null
};

const el = {
  aiModePill: document.getElementById('ai-mode-pill'),
  syncStatusPill: document.getElementById('sync-status-pill'),
  quotaPill: document.getElementById('quota-pill'),
  syncBtn: document.getElementById('sync-btn'),
  themeSelect: document.getElementById('theme-select'),
  appFavicon: document.getElementById('app-favicon'),
  appAppleIcon: document.getElementById('app-apple-icon'),
  brandLogoBtn: document.getElementById('brand-logo-btn'),
  brandLogoImg: document.getElementById('brand-logo-img'),
  heroLogoImg: document.getElementById('hero-logo-img'),
  brandTitle: document.getElementById('brand-title'),
  logoStudioBtn: document.getElementById('logo-studio-btn'),
  logoModal: document.getElementById('logo-modal'),
  logoModalClose: document.getElementById('logo-modal-close'),
  logoPreviewImg: document.getElementById('logo-preview-img'),
  brandNameInput: document.getElementById('brand-name-input'),
  logoUploadInput: document.getElementById('logo-upload-input'),
  logoResetBtn: document.getElementById('logo-reset-btn'),

  // Mobile Drawer
  mobileDrawerBtn: document.getElementById('mobile-drawer-btn'),
  sidebarDrawer: document.getElementById('sidebar-drawer'),
  drawerBackdrop: document.getElementById('drawer-backdrop'),
  drawerCloseBtn: document.getElementById('drawer-close-btn'),

  // Homepage & Auth
  homeView: document.getElementById('home-view'),
  workspaceView: document.getElementById('workspace-view'),
  navHomeBtn: document.getElementById('nav-home-btn'),
  navChatBtn: document.getElementById('nav-chat-btn'),
  logoutBtn: document.getElementById('logout-btn'),
  signedOutPanel: document.getElementById('signed-out-panel'),
  signedInPanel: document.getElementById('signed-in-panel'),
  roleCreatorCard: document.getElementById('role-creator-card'),
  roleUserCard: document.getElementById('role-user-card'),
  authTabRegister: document.getElementById('auth-tab-register'),
  authTabLogin: document.getElementById('auth-tab-login'),
  authForm: document.getElementById('auth-form'),
  nameFieldWrap: document.getElementById('name-field-wrap'),
  authName: document.getElementById('auth-name'),
  authEmail: document.getElementById('auth-email'),
  authPassword: document.getElementById('auth-password'),
  authError: document.getElementById('auth-error'),
  authSubmitBtn: document.getElementById('auth-submit-btn'),
  googleGisBtn: document.getElementById('google-gis-btn'),
  googleFallbackBtn: document.getElementById('google-fallback-btn'),
  userAvatarImg: document.getElementById('user-avatar-img'),
  welcomeUserTitle: document.getElementById('welcome-user-title'),
  welcomeUserMeta: document.getElementById('welcome-user-meta'),
  homeQuotaText: document.getElementById('home-quota-text'),
  homeResetText: document.getElementById('home-reset-text'),
  homePlanBadge: document.getElementById('home-plan-badge'),
  enterWorkspaceBtn: document.getElementById('enter-workspace-btn'),
  homeUpgradeBtn: document.getElementById('home-upgrade-btn'),
  workspaceUpgradeBtn: document.getElementById('workspace-upgrade-btn'),
  contactFooter: document.getElementById('contact-footer'),

  // Billing Modal
  billingModal: document.getElementById('billing-modal'),
  billingModalClose: document.getElementById('billing-modal-close'),
  billingModalTitle: document.getElementById('billing-modal-title'),
  billingModalDesc: document.getElementById('billing-modal-desc'),
  freeTierStatus: document.getElementById('free-tier-status'),
  payBasicBtn: document.getElementById('pay-basic-btn'),
  payProBtn: document.getElementById('pay-pro-btn'),
  managePortalBtn: document.getElementById('manage-portal-btn'),
  billingModeNote: document.getElementById('billing-mode-note'),

  // Workspace, Sidebar & Chat
  threadsList: document.getElementById('threads-list'),
  newChatBtn: document.getElementById('new-chat-btn'),
  platformsList: document.getElementById('platforms-list'),
  channelsList: document.getElementById('channels-list'),
  channelsCount: document.getElementById('channels-count'),
  languageSelect: document.getElementById('language-select'),
  ttsToggle: document.getElementById('tts-toggle'),
  neuralTtsToggle: document.getElementById('neural-tts-toggle'),
  handsfreeToggle: document.getElementById('handsfree-toggle'),
  detectedLangPill: document.getElementById('detected-lang-pill'),
  chatMessages: document.getElementById('chat-messages'),
  chatForm: document.getElementById('chat-form'),
  chatInput: document.getElementById('chat-input'),
  micBtn: document.getElementById('mic-btn'),
  micLabel: document.getElementById('mic-label'),
  sendBtn: document.getElementById('send-btn'),
  modal: document.getElementById('channel-modal'),
  modalTitle: document.getElementById('modal-title'),
  modalBody: document.getElementById('modal-body'),
  modalClose: document.getElementById('modal-close'),

  // Studio, Analytics & Trivia
  analyzerForm: document.getElementById('analyzer-form'),
  analyzerNiche: document.getElementById('analyzer-niche'),
  analyzerBtn: document.getElementById('analyzer-btn'),
  analyzerOutput: document.getElementById('analyzer-output'),
  localizerForm: document.getElementById('localizer-form'),
  localizerTitle: document.getElementById('localizer-title'),
  localizerDesc: document.getElementById('localizer-desc'),
  localizerBtn: document.getElementById('localizer-btn'),
  localizerOutput: document.getElementById('localizer-output'),
  analyticsSummary: document.getElementById('analytics-summary'),
  subsChart: document.getElementById('subs-chart'),
  langsChart: document.getElementById('langs-chart'),
  triviaScorePill: document.getElementById('trivia-score-pill'),
  triviaBox: document.getElementById('trivia-box'),
  triviaStartBtn: document.getElementById('trivia-start-btn'),

  // Admin Console
  stageAdminBtn: document.getElementById('stage-admin-btn'),
  adminStats: document.getElementById('admin-stats'),
  adminStorageBadge: document.getElementById('admin-storage-badge'),
  adminPasswordForm: document.getElementById('admin-password-form'),
  adminCurrPass: document.getElementById('admin-curr-pass'),
  adminNewPass: document.getElementById('admin-new-pass'),
  adminPassMsg: document.getElementById('admin-pass-msg'),
  adminPassBtn: document.getElementById('admin-pass-btn'),
  adminRefreshBtn: document.getElementById('admin-refresh-btn'),
  adminUsersList: document.getElementById('admin-users-list'),
  adminPaymentsList: document.getElementById('admin-payments-list')
};

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${Number(count) === 1 ? singular : pluralForm}`;
}

function formatMessageHtml(text = '') {
  const escaped = escapeHtml(text);
  const linked = escaped
    .replace(/^---+\s*$/gm, '<hr class="msg-hr" />')
    .replace(/^### (.+)$/gm, '<strong>$1</strong>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/_([^_]+)_/g, '<em>$1</em>')
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');

  return linked
    .split(/\n{2,}/)
    .map((para) => {
      const trimmed = para.trim();
      if (trimmed === '<hr class="msg-hr" />') return trimmed;
      return `<p>${para.replace(/\n/g, '<br>')}</p>`;
    })
    .join('');
}

function stopCurrentAudio() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (state.currentAudio) {
    state.currentAudio.pause();
    state.currentAudio = null;
  }
}

async function speakText(text, bcp47 = 'en-US', onDone = null) {
  stopCurrentAudio();

  if (el.neuralTtsToggle?.checked) {
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        state.currentAudio = audio;
        audio.onended = () => {
          URL.revokeObjectURL(url);
          state.currentAudio = null;
          onDone?.();
        };
        await audio.play();
        return;
      }
    } catch {
      // Fall back to browser speechSynthesis
    }
  }

  if (!('speechSynthesis' in window)) {
    onDone?.();
    return;
  }
  const clean = text.replace(/\*\*|_/g, '').replace(/https?:\/\/\S+/g, '');
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = bcp47;

  const voices = window.speechSynthesis.getVoices();
  const langPrefix = bcp47.split('-')[0].toLowerCase();
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
  if (matchedVoice) utterance.voice = matchedVoice;

  utterance.onend = () => onDone?.();
  window.speechSynthesis.speak(utterance);
}

function createMessageElement({ role, text, languageName = '', bcp47 = 'en-US', dir = 'ltr', videos = [], sources = [], mode = '' }) {
  const wrapper = document.createElement('div');
  wrapper.className = `message ${role}`;
  if (dir === 'rtl') wrapper.setAttribute('dir', 'rtl');

  const meta = document.createElement('div');
  meta.className = 'message-meta';
  const botName = el.brandTitle?.textContent || DEFAULT_BRAND_TITLE;
  meta.innerHTML = `
    <span class="sender">${role === 'user' ? escapeHtml(state.user?.name || 'You') : `${escapeHtml(botName)}${mode ? ` (${escapeHtml(mode)})` : ''}`}</span>
    ${languageName ? `<span class="lang-tag">${escapeHtml(languageName)}</span>` : ''}
  `;

  const body = document.createElement('div');
  body.className = 'message-body';
  body.innerHTML = formatMessageHtml(text);

  wrapper.appendChild(meta);
  wrapper.appendChild(body);

  if (role === 'bot') {
    const extras = document.createElement('div');
    extras.className = 'message-extras';
    wrapper.appendChild(extras);
    populateBotExtras(extras, { text, bcp47, videos, sources });
  }

  return { wrapper, body, meta, extras: wrapper.querySelector('.message-extras') };
}

function populateBotExtras(container, { text, bcp47 = 'en-US', videos = [], sources = [] }) {
  if (!container) return;
  container.innerHTML = '';

  if (Array.isArray(videos) && videos.length > 0) {
    const grid = document.createElement('div');
    grid.className = 'video-cards-grid';
    for (const v of videos.slice(0, 3)) {
      const card = document.createElement('a');
      card.className = 'video-card';
      card.href = v.url;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
      card.innerHTML = `
        <img src="${escapeHtml(v.thumbnail)}" alt="${escapeHtml(v.title)}" loading="lazy" />
        <div class="video-card-info">
          <div class="video-card-title">${escapeHtml(v.title)}</div>
          <div class="video-card-meta">${escapeHtml(v.channelName)} • ${escapeHtml((v.publishedAt || '').slice(0, 10))}</div>
        </div>
      `;
      grid.appendChild(card);
    }
    container.appendChild(grid);
  }

  const footer = document.createElement('div');
  footer.className = 'message-footer';

  for (const src of (sources || []).slice(0, 4)) {
    const a = document.createElement('a');
    a.className = 'source-link';
    a.href = src.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = src.title;
    footer.appendChild(a);
  }

  const speakBtn = document.createElement('button');
  speakBtn.type = 'button';
  speakBtn.className = 'speak-btn';
  speakBtn.textContent = '🔊 Speak';
  speakBtn.addEventListener('click', () => speakText(text, bcp47));
  footer.appendChild(speakBtn);

  container.appendChild(footer);
}

function appendMessage(opts) {
  const created = createMessageElement(opts);
  el.chatMessages.appendChild(created.wrapper);
  el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
  return created;
}

function getPlatformLogoSvg(platform = '') {
  const key = platform.toLowerCase();
  if (key.includes('youtube')) {
    return '<svg viewBox="0 0 24 24" fill="#FF0000"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z"/></svg>';
  }
  if (key.includes('instagram')) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="#E4405F" stroke-width="2"><rect x="2.5" y="2.5" width="19" height="19" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.6" cy="6.4" r="1.1" fill="#E4405F" stroke="none"/></svg>';
  }
  if (key.includes('x (twitter)') || key.includes('twitter')) {
    return '<svg viewBox="0 0 24 24" fill="#0F172A"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.9L6 22H2.9l7.3-8.4L1.5 2H8l4.4 6.2L18.9 2zm-1.1 18h1.7L7.2 3.9H5.4L17.8 20z"/></svg>';
  }
  if (key.includes('facebook')) {
    return '<svg viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.3c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>';
  }
  if (key.includes('threads')) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="#0F172A" stroke-width="2"><path d="M16.5 11.4c-.3-2.6-2-4.2-4.7-4.2-2.7 0-4.6 1.8-4.6 4.8 0 3 1.9 4.8 4.8 4.8 2 0 3.5-.8 4.3-2.1M16.5 11.4c.1 2.2-.8 3.6-2.3 3.6-1.3 0-2.1-.8-2.1-2s.9-2 2.2-2c1.1 0 1.9.4 2.2 1.2"/><circle cx="12" cy="12" r="9.5"/></svg>';
  }
  if (key.includes('twitch')) {
    return '<svg viewBox="0 0 24 24" fill="#9146FF"><path d="M4.3 2L2 5.4v14.8h5.3V22l2.8-1.8h3.9l6.7-6.7V2H4.3zm14.5 10.6l-3 3h-4.6l-2.6 2.6v-2.6H4.6V4.2h14.2v8.4zm-3-5.2v5.1h-2V7.4h2zm-5.2 0v5.1h-2V7.4h2z"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" fill="#0284C7"><circle cx="12" cy="12" r="9"/></svg>';
}

function renderPlatforms(kb) {
  const ytCount = kb.youtube?.syncedChannels || 0;
  const ytTotal = kb.youtube?.totalChannels || 17;
  const ytRow = {
    platform: 'YouTube Network',
    handle: `${ytTotal} Verified Channels`,
    url: 'https://www.youtube.com/@MrBeast',
    syncState: ytCount > 0 ? kb.youtube.status : 'not-synced'
  };

  const rows = [ytRow, ...(kb.socialPlatforms || [])];
  el.platformsList.innerHTML = '';

  for (const item of rows) {
    const div = document.createElement('div');
    div.className = 'platform-item';

    const statusClass =
      item.syncState?.startsWith('live') ? 'status-live' :
      item.syncState === 'credentials-required' ? 'status-creds' : 'status-dir';

    const statusText =
      item.syncState === 'live-api-and-rss' ? 'Live API+RSS' :
      item.syncState === 'live-rss' ? 'Live RSS' :
      item.syncState === 'live-api' ? 'Live API' :
      item.syncState === 'credentials-required' ? 'API Key Needed' : 'Verified Link';

    div.innerHTML = `
      <div class="platform-left">
        <span class="platform-icon" aria-hidden="true">${getPlatformLogoSvg(item.platform)}</span>
        <div>
          <a class="item-title" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.platform)}</a>
          <div class="item-sub">${escapeHtml(item.handle)}</div>
        </div>
      </div>
      <span class="status-dot ${statusClass}">${statusText}</span>
    `;
    el.platformsList.appendChild(div);
  }
}

function openChannelModal(ch) {
  el.modalTitle.textContent = `${ch.liveTitle || ch.name} (${ch.handle})`;
  const stats = ch.statistics
    ? `<p class="item-sub">Subscribers: ${Number(ch.statistics.subscriberCount).toLocaleString()} • Views: ${Number(ch.statistics.viewCount).toLocaleString()} • Videos: ${Number(ch.statistics.videoCount).toLocaleString()}</p>`
    : '';

  const videosHtml = (ch.videos || []).length
    ? ch.videos
        .map(
          (v) => `
      <div class="video-row">
        <a href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(v.title)}</a>
        <div class="item-sub">Published: ${escapeHtml((v.publishedAt || '').slice(0, 10))}</div>
      </div>`
        )
        .join('')
    : '<p class="item-sub">Click "Sync" to load latest videos from this channel RSS feed.</p>';

  el.modalBody.innerHTML = `
    <div>
      <strong>Language:</strong> ${escapeHtml(ch.languageName)}<br>
      <strong>Status:</strong> ${escapeHtml(ch.status)}<br>
      <strong>URL:</strong> <a href="${escapeHtml(ch.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(ch.url)}</a>
      ${stats}
      <p class="item-sub">${escapeHtml(ch.notes || '')}</p>
    </div>
    ${videosHtml}
  `;
  el.modal.classList.remove('hidden');
}

function renderChannels(kb) {
  const all = kb.youtube?.channels || [];
  const filtered =
    state.channelFilter === 'all' ? all : all.filter((c) => c.category === state.channelFilter);

  el.channelsCount.textContent = String(filtered.length);
  el.channelsList.innerHTML = '';

  for (const ch of filtered) {
    const div = document.createElement('div');
    div.className = 'channel-item';
    const videoCount = ch.videos?.length || 0;
    const isConsolidated = ch.syncState === 'consolidated';
    const latestDate = ch.latestPublishedAt
      ? ch.latestPublishedAt.slice(0, 10)
      : (isConsolidated ? 'Multi-audio on @MrBeast' : 'Not synced');
    const subMeta = isConsolidated
      ? `${escapeHtml(ch.languageName)} • Consolidated on @MrBeast`
      : `${escapeHtml(ch.languageName)} • ${plural(videoCount, 'video')} • ${latestDate}`;

    div.innerHTML = `
      <div class="channel-left">
        <span class="platform-icon" aria-hidden="true">${getPlatformLogoSvg('youtube')}</span>
        <div>
          <div class="item-title">${escapeHtml(ch.liveTitle || ch.name)}</div>
          <div class="item-sub">${subMeta}</div>
        </div>
      </div>
      <span class="status-dot ${ch.syncState?.startsWith('live') ? 'status-live' : 'status-dir'}">
        ${ch.status === 'active' ? 'Active' : (isConsolidated ? 'Multi-Audio' : 'Legacy/Dub')}
      </span>
    `;
    div.addEventListener('click', () => {
      closeMobileDrawer();
      openChannelModal(ch);
    });
    el.channelsList.appendChild(div);
  }
}

function renderAnalytics(kb) {
  if (!kb) return;
  const channels = kb.youtube?.channels || [];
  const withStats = channels.filter((c) => c.statistics?.subscriberCount);
  const totalSubs = withStats.reduce((sum, c) => sum + Number(c.statistics.subscriberCount || 0), 0);
  const totalViews = withStats.reduce((sum, c) => sum + Number(c.statistics.viewCount || 0), 0);
  const totalVideos = kb.youtube?.totalVideosCollected || 0;
  const langChannels = channels.filter((c) => c.category === 'language').length;
  const uniqueLangs = new Set(channels.map((c) => c.language)).size;

  el.analyticsSummary.innerHTML = `
    <div class="stat-box"><strong>${(totalSubs / 1e6).toFixed(1)}M+</strong><span>Total Network Subs</span></div>
    <div class="stat-box"><strong>${(totalViews / 1e9).toFixed(1)}B+</strong><span>Total Channel Views</span></div>
    <div class="stat-box"><strong>${channels.length}</strong><span>Verified (${uniqueLangs} Langs, ${langChannels} Dubs)</span></div>
    <div class="stat-box"><strong>${totalVideos}</strong><span>Latest Synced Videos</span></div>
  `;

  const topSubs = [...channels]
    .sort((a, b) => Number(b.statistics?.subscriberCount || 0) - Number(a.statistics?.subscriberCount || 0))
    .slice(0, 8);
  const maxSub = Math.max(1, Number(topSubs[0]?.statistics?.subscriberCount || 1));

  el.subsChart.innerHTML = topSubs
    .map((ch) => {
      const subs = Number(ch.statistics?.subscriberCount || 0);
      const pct = Math.max(4, Math.round((subs / maxSub) * 100));
      const label = subs ? `${(subs / 1e6).toFixed(1)}M` : `${ch.videos?.length || 0} vids`;
      return `
        <div class="bar-row">
          <div class="bar-label-row"><span>${escapeHtml(ch.liveTitle || ch.name)}</span><span>${label}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>`;
    })
    .join('');

  const byLang = {};
  for (const ch of channels) {
    const lang = ch.languageName.split('(')[0].trim();
    byLang[lang] = (byLang[lang] || 0) + 1;
  }
  const langEntries = Object.entries(byLang).sort((a, b) => b[1] - a[1]);
  const maxLang = Math.max(1, langEntries[0]?.[1] || 1);

  el.langsChart.innerHTML = langEntries
    .map(([lang, count]) => {
      const pct = Math.round((count / maxLang) * 100);
      return `
        <div class="bar-row">
          <div class="bar-label-row"><span>${escapeHtml(lang)}</span><span>${plural(count, 'channel')}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>`;
    })
    .join('');
}

async function refreshThreads() {
  if (!state.user) {
    state.threads = [];
    el.threadsList.innerHTML = '';
    return;
  }
  try {
    const res = await fetch('/api/chats');
    if (!res.ok) return;
    const data = await res.json();
    state.threads = data.threads || [];
    renderThreadsList();
  } catch {
    // Ignore transient errors
  }
}

function renderThreadsList() {
  el.threadsList.innerHTML = '';
  if (state.threads.length === 0) {
    el.threadsList.innerHTML = '<p class="item-sub">No saved chats yet. Ask a question to start.</p>';
    return;
  }

  for (const t of state.threads) {
    const div = document.createElement('div');
    div.className = `thread-item${t.id === state.currentThreadId ? ' active' : ''}`;
    div.innerHTML = `
      <div class="thread-title" title="${escapeHtml(t.title)}">${escapeHtml(t.title)}</div>
      <button class="thread-del-btn" type="button" title="Delete chat">✕</button>
    `;

    div.querySelector('.thread-title').addEventListener('click', () => loadThread(t.id));
    div.querySelector('.thread-del-btn').addEventListener('click', async (e) => {
      e.stopPropagation();
      await fetch(`/api/chats/${encodeURIComponent(t.id)}`, { method: 'DELETE' });
      if (state.currentThreadId === t.id) startNewChat();
      await refreshThreads();
    });
    el.threadsList.appendChild(div);
  }
}

async function loadThread(threadId) {
  const res = await fetch(`/api/chats/${encodeURIComponent(threadId)}`);
  if (!res.ok) return;
  const data = await res.json();
  const thread = data.thread;
  if (!thread) return;

  state.currentThreadId = thread.id;
  state.history = (thread.messages || []).map((m) => ({ role: m.role, content: m.content }));
  el.chatMessages.innerHTML = '';

  for (const m of thread.messages || []) {
    appendMessage({
      role: m.role === 'assistant' ? 'bot' : 'user',
      text: m.content,
      languageName: m.meta?.languageName || '',
      bcp47: m.meta?.bcp47 || 'en-US',
      dir: m.meta?.dir || 'ltr',
      videos: m.meta?.videos || [],
      sources: m.meta?.sources || [],
      mode: m.meta?.mode || ''
    });
  }

  renderThreadsList();
  switchStage('chat');
  closeMobileDrawer();
}

function startNewChat() {
  state.currentThreadId = null;
  state.history = [];
  el.chatMessages.innerHTML = `
    <div class="message bot">
      <div class="message-meta">
        <span class="sender">${escapeHtml(el.brandTitle?.textContent || DEFAULT_BRAND_TITLE)}</span>
        <span class="lang-tag">New Conversation</span>
      </div>
      <div class="message-body">
        <p>Started a new chat! Ask anything about MrBeast in <strong>any language</strong> by typing or tapping <strong>🎤 Speak</strong>.</p>
      </div>
    </div>`;
  renderThreadsList();
  closeMobileDrawer();
}

function openMobileDrawer() {
  el.sidebarDrawer?.classList.add('open');
  el.drawerBackdrop?.classList.remove('hidden');
}

function closeMobileDrawer() {
  el.sidebarDrawer?.classList.remove('open');
  el.drawerBackdrop?.classList.add('hidden');
}

function switchStage(stageName) {
  document.querySelectorAll('.stage-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.stage === stageName);
  });
  document.querySelectorAll('.stage-panel').forEach((p) => p.classList.add('hidden'));
  const target = document.getElementById(`stage-${stageName}`);
  if (target) target.classList.remove('hidden');
  if (stageName === 'analytics' && state.kb) renderAnalytics(state.kb);
  if (stageName === 'admin' && state.user?.isAdmin) loadAdminOverview();
}

function showView(viewName) {
  const inWorkspace = viewName === 'workspace' && Boolean(state.user);
  document.body.classList.toggle('in-workspace', inWorkspace);
  if (inWorkspace) {
    el.homeView.classList.add('hidden');
    el.workspaceView.classList.remove('hidden');
    el.mobileDrawerBtn?.classList.remove('hidden');
  } else {
    closeMobileDrawer();
    el.workspaceView.classList.add('hidden');
    el.homeView.classList.remove('hidden');
    el.mobileDrawerBtn?.classList.add('hidden');
  }
}

function renderAuthState() {
  const user = state.user;
  if (!user) {
    el.signedOutPanel.classList.remove('hidden');
    el.signedInPanel.classList.add('hidden');
    el.quotaPill.classList.add('hidden');
    el.navHomeBtn.classList.add('hidden');
    el.navChatBtn.classList.add('hidden');
    el.logoutBtn.classList.add('hidden');
    el.stageAdminBtn?.classList.add('hidden');
    if (!document.getElementById('stage-admin')?.classList.contains('hidden')) {
      switchStage('chat');
    }
    showView('home');
    return;
  }

  el.signedOutPanel.classList.add('hidden');
  el.signedInPanel.classList.remove('hidden');
  el.quotaPill.classList.remove('hidden');
  el.navHomeBtn.classList.remove('hidden');
  el.navChatBtn.classList.remove('hidden');
  el.logoutBtn.classList.remove('hidden');
  el.stageAdminBtn?.classList.toggle('hidden', !user.isAdmin);
  el.homeUpgradeBtn?.classList.toggle('hidden', Boolean(user.isAdmin));
  el.workspaceUpgradeBtn?.classList.toggle('hidden', Boolean(user.isAdmin));
  if (!user.isAdmin && !document.getElementById('stage-admin')?.classList.contains('hidden')) {
    switchStage('chat');
  }

  const q = user.quota || {};
  const usedToday = q.used || 0;
  let quotaLabel = '';
  let shortQuotaLabel = '';
  let resetLabel = '';

  if (user.isAdmin) {
    quotaLabel = `${plural(usedToday, 'chat')} today • Unlimited (Admin)`;
    shortQuotaLabel = `${plural(usedToday, 'chat')} • Unlimited`;
    resetLabel = 'Administrator account — full access & user management unlocked.';
  } else if (q.tier === 'pro') {
    quotaLabel = `${plural(usedToday, 'chat')} today • Unlimited (Pro)`;
    shortQuotaLabel = `${plural(usedToday, 'chat')} • Unlimited`;
  } else if (q.tier === 'basic') {
    quotaLabel = `${usedToday} / ${q.limit || 100} chats today (Basic)`;
    shortQuotaLabel = `${usedToday}/${q.limit || 100} today`;
  } else if (user.role === 'creator') {
    quotaLabel = `${usedToday} / ${q.limit || 5} permanent free chats`;
    shortQuotaLabel = `${usedToday}/${q.limit || 5} free`;
    resetLabel = 'Creator free tier does not reset weekly.';
  } else {
    quotaLabel = `${usedToday} / ${q.limit || 10} free chats this week`;
    shortQuotaLabel = `${usedToday}/${q.limit || 10} this week`;
    resetLabel = q.resetAt ? `1-week reset on ${q.resetAt.slice(0, 10)}` : '';
  }

  el.quotaPill.textContent = shortQuotaLabel;
  el.quotaPill.title = quotaLabel;
  el.homeQuotaText.textContent = quotaLabel;
  el.homeResetText.textContent = resetLabel;

  el.homePlanBadge.textContent = user.isAdmin
    ? '🛡️ Admin (Unlimited)'
    : (q.planLabel || (user.role === 'creator' ? 'Free Creator' : 'Free User'));
  el.homePlanBadge.classList.toggle('admin-badge', Boolean(user.isAdmin));
  el.welcomeUserTitle.textContent = `Welcome, ${user.name}`;
  el.welcomeUserMeta.textContent = `${user.email} • Role: ${(user.isAdmin ? 'ADMIN' : user.role).toUpperCase()}`;

  if (user.picture && el.userAvatarImg) {
    el.userAvatarImg.src = user.picture;
    el.userAvatarImg.classList.remove('hidden');
  } else if (el.userAvatarImg) {
    el.userAvatarImg.classList.add('hidden');
  }

  if (el.managePortalBtn) {
    el.managePortalBtn.classList.toggle('hidden', !(user.stripeCustomerId && state.paymentMode === 'stripe'));
  }
}

function openBillingModal(customDesc = null) {
  const user = state.user;
  const q = user?.quota || {};

  el.billingModalTitle.textContent = q.limitReached
    ? 'Free Limit Crossed — Upgrade Your Plan'
    : 'Upgrade Your Mr. Beast Bot Plan';

  if (customDesc) {
    el.billingModalDesc.textContent = customDesc;
  } else if (q.tier === 'free') {
    el.billingModalDesc.textContent =
      user?.role === 'creator'
        ? `Creator Free Tier includes 5 permanent free chats (${q.used}/5 used). Upgrade to Basic ($25/mo) or Pro ($45/mo) to unlock more chats.`
        : `User Free Tier includes 10 temporary free chats every 1 week (${q.used}/10 used). Upgrade to Basic ($25/mo) or Pro ($45/mo) anytime.`;
  } else if (q.tier === 'basic') {
    el.billingModalDesc.textContent = `You are on Basic ($25/mo, ${q.used}/${q.limit} chats today). Upgrade to Pro ($45/mo) for unlimited chats.`;
  } else {
    el.billingModalDesc.textContent = 'You are currently on Pro ($45/mo) with unlimited chats.';
  }

  if (el.freeTierStatus) {
    el.freeTierStatus.textContent = q.tier === 'free' ? (q.limitReached ? 'Limit Reached' : 'Current Plan') : 'Included';
  }

  el.payBasicBtn.disabled = q.tier === 'basic' || q.tier === 'pro';
  el.payProBtn.disabled = q.tier === 'pro';

  el.billingModeNote.textContent =
    state.paymentMode === 'stripe'
      ? 'Payment Mode: Live Stripe Checkout.'
      : 'Payment Mode: Sandbox Test Checkout (add STRIPE_SECRET_KEY in .env for real Stripe charges).';

  el.billingModal.classList.remove('hidden');
}

async function startCheckout(plan) {
  const btn = plan === 'pro' ? el.payProBtn : el.payBasicBtn;
  btn.disabled = true;

  try {
    const res = await fetch('/api/billing/create-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan })
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || 'Checkout failed.');
      return;
    }

    if (data.mode === 'stripe' && data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
      return;
    }

    const doneRes = await fetch('/api/billing/sandbox-complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan })
    });
    const doneData = await doneRes.json();
    if (doneRes.ok && doneData.user) {
      state.user = doneData.user;
      renderAuthState();
      el.billingModal.classList.add('hidden');
      showView('workspace');
    } else {
      alert(doneData.error || 'Unable to upgrade plan.');
    }
  } finally {
    btn.disabled = false;
  }
}

async function handleGoogleCredentialResponse(response) {
  el.authError.classList.add('hidden');
  try {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        credential: response.credential,
        role: state.selectedRole
      })
    });
    const data = await res.json();
    if (!res.ok) {
      el.authError.textContent = data.error || 'Google Sign-In failed.';
      el.authError.classList.remove('hidden');
      return;
    }
    state.user = data.user;
    renderAuthState();
    await refreshThreads();
    showView('workspace');
  } catch (err) {
    el.authError.textContent = err.message || 'Google Sign-In failed.';
    el.authError.classList.remove('hidden');
  }
}

function initGoogleSignInButton() {
  if (!state.googleClientId || !el.googleGisBtn) {
    el.googleGisBtn?.classList.add('hidden');
    el.googleFallbackBtn?.classList.remove('hidden');
    return;
  }
  if (state.user) return;

  const tryRender = (attempts = 0) => {
    if (window.google?.accounts?.id) {
      try {
        if (!state.googleGisInitialized) {
          window.google.accounts.id.initialize({
            client_id: state.googleClientId,
            callback: handleGoogleCredentialResponse
          });
          state.googleGisInitialized = true;
        }
        el.googleGisBtn.classList.remove('hidden');
        el.googleFallbackBtn?.classList.add('hidden');
        el.googleGisBtn.innerHTML = '';
        const btnWidth = Math.round(Math.min(300, Math.max(220, (el.googleGisBtn.parentElement?.clientWidth || window.innerWidth - 96))));
        window.google.accounts.id.renderButton(el.googleGisBtn, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          width: btnWidth
        });
      } catch {
        el.googleGisBtn.classList.add('hidden');
        el.googleFallbackBtn?.classList.remove('hidden');
      }
    } else if (attempts < 20) {
      setTimeout(() => tryRender(attempts + 1), 250);
    }
  };
  tryRender();
}

async function refreshAuthMe() {
  const res = await fetch('/api/auth/me');
  const data = await res.json();
  state.user = data.user || null;
  state.paymentMode = data.paymentMode || 'sandbox';
  state.googleClientId = data.googleClientId || null;
  state.pricing = data.pricing || null;

  if (data.creatorContactEmail || data.supportEmail) {
    const parts = [];
    if (data.creatorContactEmail) parts.push(`Creator: ${data.creatorContactEmail}`);
    if (data.supportEmail) parts.push(`Support: ${data.supportEmail}`);
    el.contactFooter.textContent = parts.join(' • ');
    el.contactFooter.classList.remove('hidden');
  }

  renderAuthState();
  initGoogleSignInButton();
  if (state.user) await refreshThreads();
}

async function refreshHealthAndKb() {
  const [healthRes, kbRes] = await Promise.all([fetch('/api/health'), fetch('/api/kb')]);
  const health = await healthRes.json();
  const kb = await kbRes.json();
  state.kb = kb;

  if (health.capabilities?.geminiAi) {
    el.aiModePill.textContent = 'AI: Gemini 3.5 Lite';
    el.aiModePill.className = 'pill pill-success';
  } else if (health.capabilities?.openAi) {
    el.aiModePill.textContent = 'AI: GPT-4o-mini';
    el.aiModePill.className = 'pill pill-success';
  } else {
    el.aiModePill.textContent = 'AI: Local RAG';
    el.aiModePill.className = 'pill pill-accent';
  }

  const heroVideosCount = document.getElementById('hero-videos-count');
  if (heroVideosCount && kb.youtube?.totalVideosCollected) {
    heroVideosCount.textContent = String(kb.youtube.totalVideosCollected);
  }

  if (kb.lastSyncedAt) {
    const totalCh = kb.youtube.totalChannels || 17;
    const syncedCh = kb.youtube.syncedChannels || 0;
    const consolCh = kb.youtube.consolidatedChannels || 0;
    el.syncStatusPill.textContent = `Synced ${syncedCh}/${totalCh} YT • ${kb.youtube.totalVideosCollected} vids`;
    el.syncStatusPill.title = consolCh > 0
      ? `${syncedCh} live RSS channels synced, ${consolCh} consolidated into @MrBeast multi-audio.`
      : `${syncedCh} live RSS channels synced.`;
    el.syncStatusPill.className = 'pill pill-success';
  } else {
    el.syncStatusPill.textContent = 'Seed mode';
    el.syncStatusPill.className = 'pill pill-muted';
  }

  renderPlatforms(kb);
  renderChannels(kb);
  renderAnalytics(kb);
}

async function syncLiveData() {
  el.syncBtn.disabled = true;
  el.syncBtn.textContent = 'Syncing...';
  try {
    const res = await fetch('/api/sync', { method: 'POST' });
    const data = await res.json();
    if (data.ok) await refreshHealthAndKb();
  } finally {
    el.syncBtn.disabled = false;
    el.syncBtn.innerHTML = '<span class="btn-icon">⟳</span> <span class="sync-label">Sync</span>';
  }
}

async function sendChatMessage(messageText, overrideLang = null) {
  if (!state.user) {
    showView('home');
    return;
  }

  switchStage('chat');
  const selectedLang = overrideLang || el.languageSelect.value || 'auto';
  appendMessage({ role: 'user', text: messageText });
  el.sendBtn.disabled = true;

  const botMsg = appendMessage({ role: 'bot', text: 'Thinking...', languageName: '...' });
  let streamedText = '';

  try {
    const res = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: messageText,
        language: selectedLang,
        threadId: state.currentThreadId,
        history: state.history
      })
    });

    if (res.status === 401) {
      botMsg.wrapper.remove();
      state.user = null;
      renderAuthState();
      return;
    }

    if (res.status === 402) {
      const data = await res.json();
      if (data.quota && state.user) {
        state.user.quota = data.quota;
        renderAuthState();
      }
      botMsg.body.innerHTML = formatMessageHtml(data.error);
      openBillingModal(data.error);
      return;
    }

    if (!res.ok || !res.body) {
      botMsg.body.innerHTML = formatMessageHtml('Error generating response.');
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let finalPayload = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const evt = JSON.parse(jsonStr);
          if (evt.type === 'delta') {
            streamedText += evt.text;
            botMsg.body.innerHTML = formatMessageHtml(streamedText);
            el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
          } else if (evt.type === 'done') {
            finalPayload = evt;
          } else if (evt.type === 'error') {
            botMsg.body.innerHTML = formatMessageHtml(evt.error || 'Streaming failed.');
          }
        } catch {
          // Ignore partial line
        }
      }
    }

    if (finalPayload) {
      if (finalPayload.quota && state.user) {
        state.user.quota = finalPayload.quota;
        renderAuthState();
      }
      if (finalPayload.threadId) {
        state.currentThreadId = finalPayload.threadId;
        refreshThreads();
      }

      el.detectedLangPill.textContent = `${finalPayload.languageName} (${finalPayload.detectedLanguage})`;
      if (finalPayload.dir === 'rtl') botMsg.wrapper.setAttribute('dir', 'rtl');

      const botName = el.brandTitle?.textContent || DEFAULT_BRAND_TITLE;
      botMsg.meta.innerHTML = `
        <span class="sender">${escapeHtml(botName)} (${escapeHtml(finalPayload.mode)})</span>
        <span class="lang-tag">${escapeHtml(finalPayload.nativeName || finalPayload.languageName)}</span>
      `;
      botMsg.body.innerHTML = formatMessageHtml(finalPayload.reply);
      populateBotExtras(botMsg.extras, {
        text: finalPayload.reply,
        bcp47: finalPayload.bcp47,
        videos: finalPayload.videos || [],
        sources: finalPayload.sources || []
      });

      state.history.push({ role: 'user', content: messageText });
      state.history.push({ role: 'assistant', content: finalPayload.reply });

      if (el.ttsToggle.checked) {
        speakText(finalPayload.reply, finalPayload.bcp47, () => {
          if (el.handsfreeToggle?.checked && !state.isRecording) {
            startVoiceRecognition();
          }
        });
      }
    }
  } finally {
    el.sendBtn.disabled = false;
  }
}

function startVoiceRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition || state.isRecording) return;

  stopCurrentAudio();
  const recognition = new SpeechRecognition();
  const chosen = state.languages.find((l) => l.code === el.languageSelect.value);
  recognition.lang = chosen && chosen.code !== 'auto' ? chosen.bcp47 : navigator.language || 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  state.recognition = recognition;
  state.isRecording = true;
  el.micBtn.classList.add('recording');
  el.micLabel.textContent = 'Listening...';

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || '';
    if (transcript) {
      el.chatInput.value = '';
      sendChatMessage(transcript);
    }
  };

  recognition.onerror = () => {
    state.isRecording = false;
    el.micBtn.classList.remove('recording');
    el.micLabel.textContent = 'Speak';
  };

  recognition.onend = () => {
    state.isRecording = false;
    el.micBtn.classList.remove('recording');
    el.micLabel.textContent = 'Speak';
  };

  recognition.start();
}

function setupVoiceInput() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    el.micBtn.disabled = true;
    el.micLabel.textContent = 'No Mic';
    return;
  }

  el.micBtn.addEventListener('click', () => {
    if (state.isRecording && state.recognition) {
      state.recognition.stop();
      return;
    }
    startVoiceRecognition();
  });
}

function setupStudioAndTrivia() {
  document.querySelectorAll('.stage-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchStage(btn.dataset.stage));
  });

  el.analyzerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.analyzerBtn.disabled = true;
    el.analyzerOutput.classList.remove('hidden');
    el.analyzerOutput.innerHTML = 'Analyzing MrBeast title formulas...';

    try {
      const res = await fetch('/api/creator/analyze-titles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          niche: el.analyzerNiche.value.trim(),
          language: el.languageSelect.value || 'en'
        })
      });
      const data = await res.json();
      el.analyzerOutput.innerHTML = res.ok
        ? formatMessageHtml(data.analysis)
        : `<p class="form-error">${escapeHtml(data.error)}</p>`;
    } finally {
      el.analyzerBtn.disabled = false;
    }
  });

  el.localizerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const targetLanguages = Array.from(document.querySelectorAll('.lang-checkboxes input:checked')).map((c) => c.value);
    if (targetLanguages.length === 0) return;

    el.localizerBtn.disabled = true;
    el.localizerOutput.classList.remove('hidden');
    el.localizerOutput.innerHTML = 'Localizing into selected languages...';

    try {
      const res = await fetch('/api/creator/localize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: el.localizerTitle.value.trim(),
          description: el.localizerDesc.value.trim(),
          targetLanguages
        })
      });
      const data = await res.json();
      if (!res.ok) {
        el.localizerOutput.innerHTML = `<p class="form-error">${escapeHtml(data.error)}</p>`;
        return;
      }

      el.localizerOutput.innerHTML = (data.localizations || [])
        .map(
          (item) => `
          <div class="loc-item">
            <strong>${escapeHtml(item.languageName)} (${escapeHtml(item.code)})</strong>
            <div>${escapeHtml(item.title)}</div>
            ${item.description ? `<span class="item-sub">${escapeHtml(item.description)}</span>` : ''}
            ${item.hook ? `<span class="item-sub"><em>Hook:</em> ${escapeHtml(item.hook)}</span>` : ''}
          </div>`
        )
        .join('');
    } finally {
      el.localizerBtn.disabled = false;
    }
  });

  el.triviaStartBtn?.addEventListener('click', loadNextTrivia);
}

async function loadNextTrivia() {
  el.triviaBox.innerHTML = '<p class="item-sub">Generating verified MrBeast trivia...</p>';
  const res = await fetch('/api/trivia/next', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language: el.languageSelect.value || 'en' })
  });
  const q = await res.json();
  if (!res.ok) {
    el.triviaBox.innerHTML = `<p class="form-error">${escapeHtml(q.error)}</p>`;
    return;
  }

  state.currentTrivia = q;
  el.triviaBox.innerHTML = `
    <p><strong>${escapeHtml(q.question)}</strong></p>
    <div class="trivia-options">
      ${(q.options || [])
        .map((opt, idx) => `<button class="btn trivia-opt" data-idx="${idx}" type="button">${escapeHtml(opt)}</button>`)
        .join('')}
    </div>
    <div id="trivia-feedback" class="hidden"></div>
  `;

  el.triviaBox.querySelectorAll('.trivia-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      const chosen = Number(btn.dataset.idx);
      const isRight = chosen === q.correctIndex;
      el.triviaBox.querySelectorAll('.trivia-opt').forEach((b) => {
        b.disabled = true;
        const idx = Number(b.dataset.idx);
        if (idx === q.correctIndex) b.classList.add('correct');
        else if (idx === chosen) b.classList.add('wrong');
      });

      if (isRight) {
        state.triviaScore += 10;
        state.triviaStreak += 1;
      } else {
        state.triviaStreak = 0;
      }
      el.triviaScorePill.textContent = `Score: ${state.triviaScore} • Streak: ${state.triviaStreak}`;

      const fb = document.getElementById('trivia-feedback');
      fb.classList.remove('hidden');
      fb.innerHTML = `
        <p><strong>${isRight ? '✅ Correct!' : '❌ Not quite!'}</strong> ${escapeHtml(q.explanation || '')}</p>
        <button id="trivia-next-btn" class="btn btn-primary" type="button">Next Question →</button>
      `;
      document.getElementById('trivia-next-btn').addEventListener('click', loadNextTrivia);
    });
  });
}

function applyBrandLogo(logoSrc = DEFAULT_LOGO_PATH) {
  const src = logoSrc || DEFAULT_LOGO_PATH;
  if (el.brandLogoImg) el.brandLogoImg.src = src;
  if (el.heroLogoImg) el.heroLogoImg.src = src;
  if (el.logoPreviewImg) el.logoPreviewImg.src = src;
  if (el.appFavicon) el.appFavicon.href = src;
  if (el.appAppleIcon) el.appAppleIcon.href = src;

  document.querySelectorAll('.logo-preset-btn, .swatch').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.logo === src);
  });
  try {
    localStorage.setItem('mrbeast-bot-logo-v2', src);
  } catch {
    // Ignore storage errors
  }
}

function applyBrandTitle(title = DEFAULT_BRAND_TITLE) {
  const clean = (title || DEFAULT_BRAND_TITLE).trim() || DEFAULT_BRAND_TITLE;
  if (el.brandTitle) el.brandTitle.textContent = clean;
  if (el.brandNameInput && el.brandNameInput.value !== clean) {
    el.brandNameInput.value = clean;
  }
  document.title = `${clean} — Multilingual Creator Intelligence`;
  try {
    localStorage.setItem('mrbeast-bot-brand-title', clean);
  } catch {
    // Ignore storage errors
  }
}

function setupLogoSystem() {
  let savedLogo = DEFAULT_LOGO_PATH;
  let savedTitle = DEFAULT_BRAND_TITLE;
  try {
    savedLogo = localStorage.getItem('mrbeast-bot-logo-v2') || DEFAULT_LOGO_PATH;
    savedTitle = localStorage.getItem('mrbeast-bot-brand-title') || DEFAULT_BRAND_TITLE;
  } catch {
    // Ignore storage errors
  }
  applyBrandLogo(savedLogo);
  applyBrandTitle(savedTitle);

  const openLogoModal = () => el.logoModal?.classList.remove('hidden');
  const closeLogoModal = () => el.logoModal?.classList.add('hidden');

  el.brandLogoBtn?.addEventListener('click', openLogoModal);
  el.logoStudioBtn?.addEventListener('click', openLogoModal);
  el.logoModalClose?.addEventListener('click', closeLogoModal);
  el.logoModal?.addEventListener('click', (e) => {
    if (e.target === el.logoModal) closeLogoModal();
  });

  document.querySelectorAll('.logo-preset-btn, .swatch').forEach((btn) => {
    btn.addEventListener('click', () => applyBrandLogo(btn.dataset.logo));
  });

  el.brandNameInput?.addEventListener('input', (e) => applyBrandTitle(e.target.value));

  el.logoUploadInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applyBrandLogo(reader.result);
      }
    };
    reader.readAsDataURL(file);
  });

  el.logoResetBtn?.addEventListener('click', () => {
    applyBrandLogo(DEFAULT_LOGO_PATH);
    applyBrandTitle(DEFAULT_BRAND_TITLE);
  });
}

function applyTheme(themeName = DEFAULT_THEME) {
  const valid = ['light-sky', 'light-chrome', 'light-mint', 'light-peach'].includes(themeName)
    ? themeName
    : DEFAULT_THEME;
  document.body.setAttribute('data-theme', valid);
  if (el.themeSelect && el.themeSelect.value !== valid) {
    el.themeSelect.value = valid;
  }
  try {
    localStorage.setItem('mrbeast-bot-theme-v2', valid);
  } catch {
    // Ignore storage errors
  }
}

function updateAuthFormLabels() {
  const isCreator = state.selectedRole === 'creator';
  const isRegister = state.authMode === 'register';
  el.roleCreatorCard.classList.toggle('active', isCreator);
  el.roleUserCard.classList.toggle('active', !isCreator);
  el.authTabRegister.classList.toggle('active', isRegister);
  el.authTabLogin.classList.toggle('active', !isRegister);
  el.nameFieldWrap.classList.toggle('hidden', !isRegister);

  const roleTitle = isCreator ? 'Creator (5 Permanent Free)' : 'User (10/Week Free)';
  el.authSubmitBtn.textContent = isRegister
    ? `Create ${roleTitle} Account & Start Free`
    : 'Sign In to Account';
}

function setupAuthAndBilling() {
  el.roleCreatorCard.addEventListener('click', () => {
    state.selectedRole = 'creator';
    updateAuthFormLabels();
  });

  el.roleUserCard.addEventListener('click', () => {
    state.selectedRole = 'user';
    updateAuthFormLabels();
  });

  el.authTabRegister.addEventListener('click', () => {
    state.authMode = 'register';
    updateAuthFormLabels();
  });

  el.authTabLogin.addEventListener('click', () => {
    state.authMode = 'login';
    updateAuthFormLabels();
  });

  el.authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.authError.classList.add('hidden');
    el.authSubmitBtn.disabled = true;

    try {
      const endpoint = state.authMode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: el.authName.value.trim(),
          email: el.authEmail.value.trim(),
          password: el.authPassword.value,
          role: state.selectedRole
        })
      });
      const data = await res.json();
      if (!res.ok) {
        el.authError.textContent = data.error || 'Authentication failed.';
        el.authError.classList.remove('hidden');
        return;
      }

      state.user = data.user;
      renderAuthState();
      await refreshThreads();
      showView('workspace');
    } finally {
      el.authSubmitBtn.disabled = false;
    }
  });

  el.enterWorkspaceBtn.addEventListener('click', () => showView('workspace'));
  el.navHomeBtn.addEventListener('click', () => showView('home'));
  el.navChatBtn.addEventListener('click', () => showView('workspace'));

  el.logoutBtn.addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    state.user = null;
    state.history = [];
    state.currentThreadId = null;
    el.authForm?.reset();
    if (el.authEmail) el.authEmail.value = '';
    if (el.authPassword) el.authPassword.value = '';
    if (el.authName) el.authName.value = '';
    el.authError?.classList.add('hidden');
    state.authMode = 'login';
    updateAuthFormLabels();
    renderAuthState();
    initGoogleSignInButton();
  });

  el.homeUpgradeBtn.addEventListener('click', () => openBillingModal());
  el.workspaceUpgradeBtn.addEventListener('click', () => openBillingModal());
  el.billingModalClose.addEventListener('click', () => el.billingModal.classList.add('hidden'));
  el.billingModal.addEventListener('click', (e) => {
    if (e.target === el.billingModal) el.billingModal.classList.add('hidden');
  });

  el.payBasicBtn.addEventListener('click', () => startCheckout('basic'));
  el.payProBtn.addEventListener('click', () => startCheckout('pro'));

  el.managePortalBtn?.addEventListener('click', async () => {
    const res = await fetch('/api/billing/portal', { method: 'POST' });
    const data = await res.json();
    if (data.portalUrl) window.location.href = data.portalUrl;
    else alert(data.error || 'Unable to open billing portal.');
  });

  el.googleFallbackBtn?.addEventListener('click', () => {
    if (state.googleClientId && window.google?.accounts?.id) {
      window.google.accounts.id.prompt();
      return;
    }
    el.authError.textContent =
      'Google Sign-In requires GOOGLE_CLIENT_ID in environment variables.';
    el.authError.classList.remove('hidden');
  });

  updateAuthFormLabels();
}

async function loadAdminOverview() {
  if (!state.user?.isAdmin || !el.adminUsersList) return;
  el.adminUsersList.innerHTML = '<p class="item-sub">Loading users &amp; billing overview...</p>';

  try {
    const res = await fetch('/api/admin/overview');
    const data = await res.json();
    if (!res.ok) {
      el.adminUsersList.innerHTML = `<p class="form-error">${escapeHtml(data.error || 'Unable to load admin overview.')}</p>`;
      return;
    }

    const s = data.stats || {};
    if (el.adminStats) {
      const paidCount = (s.basicSubscribers || 0) + (s.proSubscribers || 0);
      const adminLabel = s.admins ? ` (${s.admins} Admin)` : '';
      el.adminStats.innerHTML = `
        <div class="stat-box"><strong>${s.totalUsers || 0}</strong><span>Total Accounts</span></div>
        <div class="stat-box"><strong>${s.creators || 0} / ${s.regularUsers || 0}</strong><span>Creators / Users</span></div>
        <div class="stat-box"><strong>${paidCount}</strong><span>Paid Plans${adminLabel}</span></div>
        <div class="stat-box"><strong>$${s.totalPaymentsUsd || 0}</strong><span>Total Upgrades</span></div>
      `;
    }
    if (el.adminStorageBadge) {
      el.adminStorageBadge.textContent = s.storageDriver || 'JSON';
    }

    const users = data.users || [];
    el.adminUsersList.innerHTML = users.length === 0
      ? '<p class="item-sub">No accounts found.</p>'
      : users.map((u) => {
        const isSelf = u.id === state.user?.id;
        const limitText = u.quota?.limit === 'unlimited' ? 'unlimited' : (u.quota?.limit ?? '-');
        const usedText = `${u.quota?.used ?? 0}/${limitText}`;
        return `
          <div class="admin-user-row" data-user-id="${escapeHtml(u.id)}">
            <div class="admin-user-meta">
              <div class="admin-user-title">
                <strong>${escapeHtml(u.name || u.email)}</strong>
                ${u.isAdmin ? '<span class="badge admin-badge">🛡️ Admin</span>' : ''}
                <span class="badge">${escapeHtml(u.tier.toUpperCase())}</span>
                <span class="pill pill-muted">${escapeHtml(u.authProvider || 'local')}</span>
              </div>
              <span class="item-sub">${escapeHtml(u.email)} • Usage: ${escapeHtml(usedText)}</span>
            </div>
            <div class="admin-controls">
              <select class="admin-select" data-field="role" aria-label="Role" ${isSelf ? 'disabled' : ''}>
                <option value="user" ${u.role === 'user' ? 'selected' : ''}>User</option>
                <option value="creator" ${u.role === 'creator' ? 'selected' : ''}>Creator</option>
                <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
              </select>
              <select class="admin-select" data-field="tier" aria-label="Tier" ${isSelf || u.isAdmin ? 'disabled' : ''}>
                <option value="free" ${u.tier === 'free' ? 'selected' : ''}>Free</option>
                <option value="basic" ${u.tier === 'basic' ? 'selected' : ''}>Basic ($25)</option>
                <option value="pro" ${u.tier === 'pro' ? 'selected' : ''}>Pro ($45)</option>
              </select>
              <button class="btn btn-subtle admin-btn-xs" data-action="reset-quota" type="button">Reset Quota</button>
              <button class="btn btn-subtle admin-btn-xs" data-action="delete" type="button" ${isSelf || u.isAdmin ? 'disabled' : ''}>Delete</button>
            </div>
          </div>`;
      }).join('');

    const payments = data.payments || [];
    if (el.adminPaymentsList) {
      el.adminPaymentsList.innerHTML = payments.length === 0
        ? '<p class="item-sub">No payments recorded yet.</p>'
        : payments.slice(0, 12).map((p) => `
          <div class="admin-payment-row">
            <div class="admin-user-meta">
              <strong>$${escapeHtml(String(p.amountUsd || 0))} • ${escapeHtml((p.plan || '').toUpperCase())}</strong>
              <span class="item-sub">${escapeHtml(p.provider || 'sandbox')} • ${(p.createdAt || '').slice(0, 10)}</span>
            </div>
            <span class="badge">${escapeHtml(p.status || 'completed')}</span>
          </div>`).join('');
    }
  } catch (err) {
    el.adminUsersList.innerHTML = `<p class="form-error">${escapeHtml(err.message || 'Admin load failed.')}</p>`;
  }
}

function setupAdminConsole() {
  el.adminRefreshBtn?.addEventListener('click', loadAdminOverview);

  el.adminPasswordForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.adminPassMsg.classList.remove('hidden', 'form-error', 'form-success');
    el.adminPassMsg.textContent = 'Updating password...';
    el.adminPassBtn.disabled = true;

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: el.adminCurrPass.value,
          newPassword: el.adminNewPass.value
        })
      });
      const data = await res.json();
      if (!res.ok) {
        el.adminPassMsg.classList.add('form-error');
        el.adminPassMsg.textContent = data.error || 'Could not update password.';
        return;
      }
      el.adminPassMsg.classList.add('form-success');
      el.adminPassMsg.textContent = 'Admin password updated successfully!';
      el.adminPasswordForm.reset();
    } catch (err) {
      el.adminPassMsg.classList.add('form-error');
      el.adminPassMsg.textContent = err.message || 'Could not update password.';
    } finally {
      el.adminPassBtn.disabled = false;
    }
  });

  el.adminUsersList?.addEventListener('change', async (e) => {
    const select = e.target.closest('.admin-select');
    if (!select) return;
    const row = select.closest('.admin-user-row');
    const userId = row?.dataset.userId;
    if (!userId) return;

    select.disabled = true;
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [select.dataset.field]: select.value })
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || 'Update failed.');
      }
      await loadAdminOverview();
    } finally {
      select.disabled = false;
    }
  });

  el.adminUsersList?.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const row = btn.closest('.admin-user-row');
    const userId = row?.dataset.userId;
    if (!userId) return;

    btn.disabled = true;
    try {
      if (btn.dataset.action === 'reset-quota') {
        await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ resetQuota: true })
        });
      } else if (btn.dataset.action === 'delete') {
        const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, { method: 'DELETE' });
        if (!res.ok) {
          const data = await res.json();
          alert(data.error || 'Delete failed.');
        }
      }
      await loadAdminOverview();
    } finally {
      btn.disabled = false;
    }
  });
}

async function init() {
  let savedTheme = DEFAULT_THEME;
  try {
    savedTheme = localStorage.getItem('mrbeast-bot-theme-v2') || DEFAULT_THEME;
  } catch {
    savedTheme = DEFAULT_THEME;
  }
  applyTheme(savedTheme);
  el.themeSelect?.addEventListener('change', (e) => applyTheme(e.target.value));
  setupLogoSystem();
  setupAuthAndBilling();
  setupStudioAndTrivia();
  setupAdminConsole();

  el.mobileDrawerBtn?.addEventListener('click', openMobileDrawer);
  el.drawerCloseBtn?.addEventListener('click', closeMobileDrawer);
  el.drawerBackdrop?.addEventListener('click', closeMobileDrawer);
  el.newChatBtn?.addEventListener('click', startNewChat);

  const langRes = await fetch('/api/languages');
  const langJson = await langRes.json();
  state.languages = langJson.languages || [];

  for (const lang of state.languages) {
    const opt = document.createElement('option');
    opt.value = lang.code;
    opt.textContent = `${lang.name} (${lang.nativeName})`;
    el.languageSelect.appendChild(opt);
  }

  document.querySelectorAll('.tab[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab[data-filter]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.channelFilter = btn.dataset.filter;
      if (state.kb) renderChannels(state.kb);
    });
  });

  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      sendChatMessage(chip.dataset.prompt, 'auto');
    });
  });

  el.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = el.chatInput.value.trim();
    if (!text) return;
    el.chatInput.value = '';
    sendChatMessage(text);
  });

  el.syncBtn.addEventListener('click', syncLiveData);
  el.modalClose.addEventListener('click', () => el.modal.classList.add('hidden'));
  el.modal.addEventListener('click', (e) => {
    if (e.target === el.modal) el.modal.classList.add('hidden');
  });

  setupVoiceInput();
  await Promise.all([refreshAuthMe(), refreshHealthAndKb()]);

  const params = new URLSearchParams(window.location.search);
  const stripeSessionId = params.get('stripe_session_id');
  if (stripeSessionId && state.user) {
    const verifyRes = await fetch('/api/billing/verify-stripe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: stripeSessionId })
    });
    const verifyData = await verifyRes.json();
    if (verifyRes.ok && verifyData.user) {
      state.user = verifyData.user;
      renderAuthState();
      showView('workspace');
    }
    window.history.replaceState({}, '', '/');
  }

  if (state.kb && !state.kb.lastSyncedAt) {
    await syncLiveData();
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

init().catch(console.error);
