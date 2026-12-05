const state = {
  kb: null,
  languages: [],
  channelFilter: 'all',
  history: [],
  recognition: null,
  isRecording: false
};

const el = {
  aiModePill: document.getElementById('ai-mode-pill'),
  syncStatusPill: document.getElementById('sync-status-pill'),
  syncBtn: document.getElementById('sync-btn'),
  themeSelect: document.getElementById('theme-select'),
  appFavicon: document.getElementById('app-favicon'),
  brandLogoBtn: document.getElementById('brand-logo-btn'),
  brandLogoImg: document.getElementById('brand-logo-img'),
  brandTitle: document.getElementById('brand-title'),
  logoStudioBtn: document.getElementById('logo-studio-btn'),
  logoModal: document.getElementById('logo-modal'),
  logoModalClose: document.getElementById('logo-modal-close'),
  logoPreviewImg: document.getElementById('logo-preview-img'),
  brandNameInput: document.getElementById('brand-name-input'),
  logoUploadInput: document.getElementById('logo-upload-input'),
  logoResetBtn: document.getElementById('logo-reset-btn'),
  platformsList: document.getElementById('platforms-list'),
  channelsList: document.getElementById('channels-list'),
  channelsCount: document.getElementById('channels-count'),
  languageSelect: document.getElementById('language-select'),
  ttsToggle: document.getElementById('tts-toggle'),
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
  modalClose: document.getElementById('modal-close')
};

function escapeHtml(str = '') {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMessageHtml(text = '') {
  const escaped = escapeHtml(text);
  const linked = escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/_([^_]+)_/g, '<em>$1</em>')
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');

  return linked
    .split(/\n{2,}/)
    .map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function speakText(text, bcp47 = 'en-US') {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const clean = text.replace(/\*\*|_/g, '').replace(/https?:\/\/\S+/g, '');
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = bcp47;

  const voices = window.speechSynthesis.getVoices();
  const langPrefix = bcp47.split('-')[0].toLowerCase();
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase() === bcp47.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
  if (matchedVoice) utterance.voice = matchedVoice;

  window.speechSynthesis.speak(utterance);
}

function appendMessage({ role, text, languageName = '', bcp47 = 'en-US', dir = 'ltr', sources = [], mode = '' }) {
  const wrapper = document.createElement('div');
  wrapper.className = `message ${role}`;
  if (dir === 'rtl') wrapper.setAttribute('dir', 'rtl');

  const meta = document.createElement('div');
  meta.className = 'message-meta';
  meta.innerHTML = `
    <span class="sender">${role === 'user' ? 'You' : `MrBeast OmniChat${mode ? ` (${mode})` : ''}`}</span>
    ${languageName ? `<span class="lang-tag">${escapeHtml(languageName)}</span>` : ''}
  `;

  const body = document.createElement('div');
  body.className = 'message-body';
  body.innerHTML = formatMessageHtml(text);

  wrapper.appendChild(meta);
  wrapper.appendChild(body);

  if (role === 'bot') {
    const footer = document.createElement('div');
    footer.className = 'message-footer';

    for (const src of sources.slice(0, 4)) {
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

    wrapper.appendChild(footer);
  }

  el.chatMessages.appendChild(wrapper);
  el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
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
    return '<svg viewBox="0 0 24 24" fill="#F3F6FC"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.9L6 22H2.9l7.3-8.4L1.5 2H8l4.4 6.2L18.9 2zm-1.1 18h1.7L7.2 3.9H5.4L17.8 20z"/></svg>';
  }
  if (key.includes('facebook')) {
    return '<svg viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.3c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>';
  }
  if (key.includes('threads')) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="#F3F6FC" stroke-width="2"><path d="M16.5 11.4c-.3-2.6-2-4.2-4.7-4.2-2.7 0-4.6 1.8-4.6 4.8 0 3 1.9 4.8 4.8 4.8 2 0 3.5-.8 4.3-2.1M16.5 11.4c.1 2.2-.8 3.6-2.3 3.6-1.3 0-2.1-.8-2.1-2s.9-2 2.2-2c1.1 0 1.9.4 2.2 1.2"/><circle cx="12" cy="12" r="9.5"/></svg>';
  }
  if (key.includes('twitch')) {
    return '<svg viewBox="0 0 24 24" fill="#9146FF"><path d="M4.3 2L2 5.4v14.8h5.3V22l2.8-1.8h3.9l6.7-6.7V2H4.3zm14.5 10.6l-3 3h-4.6l-2.6 2.6v-2.6H4.6V4.2h14.2v8.4zm-3-5.2v5.1h-2V7.4h2zm-5.2 0v5.1h-2V7.4h2z"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" fill="#00D1FF"><circle cx="12" cy="12" r="9"/></svg>';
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
    : '<p class="item-sub">Click "Sync Live Data" to load latest videos from this channel RSS feed.</p>';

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
    const latestDate = ch.latestPublishedAt ? ch.latestPublishedAt.slice(0, 10) : 'Not synced';

    div.innerHTML = `
      <div class="channel-left">
        <span class="platform-icon" aria-hidden="true">${getPlatformLogoSvg('youtube')}</span>
        <div>
          <div class="item-title">${escapeHtml(ch.liveTitle || ch.name)}</div>
          <div class="item-sub">${escapeHtml(ch.languageName)} • ${videoCount} videos • ${latestDate}</div>
        </div>
      </div>
      <span class="status-dot ${ch.syncState?.startsWith('live') ? 'status-live' : 'status-dir'}">
        ${ch.status === 'active' ? 'Active' : 'Legacy/Dub'}
      </span>
    `;
    div.addEventListener('click', () => openChannelModal(ch));
    el.channelsList.appendChild(div);
  }
}

async function refreshHealthAndKb() {
  const [healthRes, kbRes] = await Promise.all([fetch('/api/health'), fetch('/api/kb')]);
  const health = await healthRes.json();
  const kb = await kbRes.json();
  state.kb = kb;

  if (health.capabilities?.geminiAi) {
    el.aiModePill.textContent = 'AI: Gemini 3.5 Flash (All Languages)';
    el.aiModePill.className = 'pill pill-success';
  } else if (health.capabilities?.openAi) {
    el.aiModePill.textContent = 'AI: OpenAI GPT-4o-mini (All Languages)';
    el.aiModePill.className = 'pill pill-success';
  } else {
    el.aiModePill.textContent = 'AI: Local Multilingual RAG';
    el.aiModePill.className = 'pill pill-accent';
  }

  if (kb.lastSyncedAt) {
    el.syncStatusPill.textContent = `Synced ${kb.youtube.syncedChannels}/${kb.youtube.totalChannels} YT • ${kb.youtube.totalVideosCollected} videos`;
    el.syncStatusPill.className = 'pill pill-success';
  } else {
    el.syncStatusPill.textContent = 'Seed mode — Click Sync Live Data';
    el.syncStatusPill.className = 'pill pill-muted';
  }

  renderPlatforms(kb);
  renderChannels(kb);
}

async function syncLiveData() {
  el.syncBtn.disabled = true;
  el.syncBtn.textContent = 'Syncing 17 channels...';
  try {
    const res = await fetch('/api/sync', { method: 'POST' });
    const data = await res.json();
    if (data.ok) {
      await refreshHealthAndKb();
    }
  } finally {
    el.syncBtn.disabled = false;
    el.syncBtn.innerHTML = '<span class="btn-icon">⟳</span> Sync Live Data';
  }
}

async function sendChatMessage(messageText, overrideLang = null) {
  const selectedLang = overrideLang || el.languageSelect.value || 'auto';
  appendMessage({ role: 'user', text: messageText });
  el.sendBtn.disabled = true;

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: messageText,
        language: selectedLang,
        history: state.history
      })
    });
    const data = await res.json();
    if (!res.ok) {
      appendMessage({ role: 'bot', text: data.error || 'Error generating response.' });
      return;
    }

    el.detectedLangPill.textContent = `Detected: ${data.languageName} (${data.detectedLanguage})`;
    state.history.push({ role: 'user', content: messageText });
    state.history.push({ role: 'assistant', content: data.reply });

    appendMessage({
      role: 'bot',
      text: data.reply,
      languageName: `${data.nativeName || data.languageName}`,
      bcp47: data.bcp47,
      dir: data.dir,
      sources: data.sources || [],
      mode: data.mode
    });

    if (el.ttsToggle.checked) {
      speakText(data.reply, data.bcp47);
    }
  } finally {
    el.sendBtn.disabled = false;
  }
}

function setupVoiceInput() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    el.micBtn.disabled = true;
    el.micLabel.textContent = 'No Mic API';
    return;
  }

  el.micBtn.addEventListener('click', () => {
    if (state.isRecording && state.recognition) {
      state.recognition.stop();
      return;
    }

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
        el.chatInput.value = transcript;
        sendChatMessage(transcript);
        el.chatInput.value = '';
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
  });
}

const DEFAULT_LOGO_PATH = '/assets/logo-beast.svg';
const DEFAULT_BRAND_TITLE = 'MrBeast OmniChat';

function applyBrandLogo(logoSrc = DEFAULT_LOGO_PATH) {
  const src = logoSrc || DEFAULT_LOGO_PATH;
  if (el.brandLogoImg) el.brandLogoImg.src = src;
  if (el.logoPreviewImg) el.logoPreviewImg.src = src;
  if (el.appFavicon) el.appFavicon.href = src;
  document.querySelectorAll('.logo-preset-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.logo === src);
  });
  try {
    localStorage.setItem('mrbeast-omnichat-logo', src);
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
    localStorage.setItem('mrbeast-omnichat-brand-title', clean);
  } catch {
    // Ignore storage errors
  }
}

function setupLogoSystem() {
  let savedLogo = DEFAULT_LOGO_PATH;
  let savedTitle = DEFAULT_BRAND_TITLE;
  try {
    savedLogo = localStorage.getItem('mrbeast-omnichat-logo') || DEFAULT_LOGO_PATH;
    savedTitle = localStorage.getItem('mrbeast-omnichat-brand-title') || DEFAULT_BRAND_TITLE;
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

  document.querySelectorAll('.logo-preset-btn').forEach((btn) => {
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

function applyTheme(themeName = 'default') {
  document.body.setAttribute('data-theme', themeName);
  if (el.themeSelect && el.themeSelect.value !== themeName) {
    el.themeSelect.value = themeName;
  }
  try {
    localStorage.setItem('mrbeast-omnichat-theme', themeName);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

async function init() {
  let savedTheme = 'default';
  try {
    savedTheme = localStorage.getItem('mrbeast-omnichat-theme') || 'default';
  } catch {
    savedTheme = 'default';
  }
  applyTheme(savedTheme);
  el.themeSelect?.addEventListener('change', (e) => applyTheme(e.target.value));
  setupLogoSystem();

  const langRes = await fetch('/api/languages');
  const langJson = await langRes.json();
  state.languages = langJson.languages || [];

  for (const lang of state.languages) {
    const opt = document.createElement('option');
    opt.value = lang.code;
    opt.textContent = `${lang.name} (${lang.nativeName})`;
    el.languageSelect.appendChild(opt);
  }

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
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
  await refreshHealthAndKb();

  // Auto-sync live feeds on first load if not yet synced
  if (state.kb && !state.kb.lastSyncedAt) {
    await syncLiveData();
  }
}

init().catch(console.error);
