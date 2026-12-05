export const SUPPORTED_LANGUAGES = [
  { code: 'auto', name: 'Auto-Detect (Any Language)', nativeName: 'Auto', bcp47: 'en-US', dir: 'ltr' },
  { code: 'en', name: 'English', nativeName: 'English', bcp47: 'en-US', dir: 'ltr' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN', dir: 'ltr' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', bcp47: 'es-ES', dir: 'ltr' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', bcp47: 'pt-BR', dir: 'ltr' },
  { code: 'fr', name: 'French', nativeName: 'Français', bcp47: 'fr-FR', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', bcp47: 'ar-SA', dir: 'rtl' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', bcp47: 'ru-RU', dir: 'ltr' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', bcp47: 'de-DE', dir: 'ltr' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', bcp47: 'ja-JP', dir: 'ltr' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', bcp47: 'ko-KR', dir: 'ltr' },
  { code: 'zh', name: 'Chinese', nativeName: '中文', bcp47: 'zh-CN', dir: 'ltr' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', bcp47: 'bn-BD', dir: 'ltr' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', bcp47: 'ta-IN', dir: 'ltr' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', bcp47: 'te-IN', dir: 'ltr' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', bcp47: 'ur-PK', dir: 'rtl' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', bcp47: 'id-ID', dir: 'ltr' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', bcp47: 'tr-TR', dir: 'ltr' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', bcp47: 'it-IT', dir: 'ltr' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', bcp47: 'vi-VN', dir: 'ltr' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', bcp47: 'th-TH', dir: 'ltr' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', bcp47: 'nl-NL', dir: 'ltr' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', bcp47: 'pl-PL', dir: 'ltr' }
];

const LANG_MAP = Object.fromEntries(SUPPORTED_LANGUAGES.map((l) => [l.code, l]));

const LATIN_HINTS = {
  en: ['the', 'and', 'all', 'list', 'tell', 'what', 'where', 'who', 'how', 'channels', 'channel', 'latest', 'videos', 'accounts', 'social', 'media', 'about', 'his', 'is', 'are', 'with', 'from'],
  es: ['hola', 'que', 'como', 'cómo', 'cual', 'cuál', 'cuales', 'cuáles', 'quien', 'quién', 'donde', 'dónde', 'todos', 'todas', 'canales', 'vídeos', 'último', 'ultimo', 'idioma', 'idiomas', 'redes', 'cuenta', 'cuentas', 'tiene', 'cuantos', 'cuántos', 'cuanto', 'cuánto', 'suscriptores', 'español', 'por', 'para', 'con', 'los', 'las', 'del'],
  pt: ['olá', 'ola', 'quais', 'qual', 'como', 'quem', 'onde', 'todos', 'canais', 'vídeos', 'último', 'ultimo', 'idioma', 'idiomas', 'redes', 'conta', 'contas', 'tem', 'quantos', 'inscritos', 'português', 'portugues', 'brasil', 'você', 'voce', 'para', 'com', 'dos', 'das'],
  fr: ['bonjour', 'salut', 'quel', 'quels', 'quelle', 'quelles', 'comment', 'qui', 'où', 'tous', 'toutes', 'chaînes', 'chaines', 'vidéos', 'dernier', 'dernière', 'langue', 'langues', 'réseaux', 'compte', 'comptes', 'combien', 'abonnés', 'français', 'francais', 'avec', 'pour', 'est', 'les', 'des'],
  de: ['hallo', 'wie', 'was', 'wer', 'wo', 'welche', 'welcher', 'alle', 'kanäle', 'kanale', 'neueste', 'sprache', 'sprachen', 'konto', 'konten', 'hat', 'viele', 'abonnenten', 'deutsch', 'und', 'mit', 'für', 'die', 'der', 'das'],
  it: ['ciao', 'come', 'cosa', 'chi', 'dove', 'quali', 'tutti', 'canali', 'ultimo', 'lingua', 'lingue', 'account', 'quanti', 'iscritti', 'italiano', 'con', 'per', 'gli', 'delle'],
  id: ['halo', 'apa', 'siapa', 'dimana', 'kapan', 'bagaimana', 'semua', 'saluran', 'akun', 'terbaru', 'bahasa', 'berapa', 'pelanggan', 'untuk', 'dengan', 'yang', 'dan'],
  tr: ['merhaba', 'nasıl', 'nasil', 'nedir', 'kim', 'nerede', 'hangi', 'tüm', 'tum', 'kanallar', 'hesap', 'hesaplar', 'son', 'dil', 'diller', 'kaç', 'kac', 'abone', 'türkçe', 've', 'ile'],
  nl: ['hallo', 'hoe', 'wat', 'wie', 'waar', 'welke', 'alle', 'kanalen', 'nieuwste', 'taal', 'talen', 'hoeveel', 'abonnees', 'nederlands', 'met', 'voor', 'van', 'het'],
  pl: ['cześć', 'czesc', 'jak', 'co', 'kto', 'gdzie', 'jakie', 'wszystkie', 'kanały', 'kanaly', 'najnowszy', 'język', 'jezyk', 'konta', 'ile', 'subskrybentów', 'oraz']
};

export function getLanguageMeta(code) {
  return LANG_MAP[code] || LANG_MAP.en;
}

/**
 * Detects the language of a text message via Unicode script inspection + Latin stopword scoring.
 */
export function detectLanguage(text = '', preferredCode = 'auto') {
  if (preferredCode && preferredCode !== 'auto' && LANG_MAP[preferredCode]) {
    return LANG_MAP[preferredCode];
  }

  const sample = text.trim();
  if (!sample) return LANG_MAP.en;

  // Script-based detection (highly reliable)
  if (/[\u0900-\u097F]/.test(sample)) return LANG_MAP.hi; // Devanagari -> Hindi
  if (/[\u0980-\u09FF]/.test(sample)) return LANG_MAP.bn; // Bengali
  if (/[\u0B80-\u0BFF]/.test(sample)) return LANG_MAP.ta; // Tamil
  if (/[\u0C00-\u0C7F]/.test(sample)) return LANG_MAP.te; // Telugu
  if (/[\u0E00-\u0E7F]/.test(sample)) return LANG_MAP.th; // Thai
  if (/[\uAC00-\uD7AF]/.test(sample)) return LANG_MAP.ko; // Korean Hangul
  if (/[\u3040-\u30FF]/.test(sample)) return LANG_MAP.ja; // Japanese Hiragana/Katakana
  if (/[\u4E00-\u9FFF]/.test(sample)) return LANG_MAP.zh; // Chinese Han
  if (/[\u0400-\u04FF]/.test(sample)) return LANG_MAP.ru; // Cyrillic -> Russian
  if (/[\u0600-\u06FF]/.test(sample)) {
    // Distinguish Urdu-specific letters (ٹ ڈ ڑ ں ے ہ) from Arabic
    if (/[\u0679\u0688\u0691\u06BA\u06D2\u06C1]/.test(sample)) return LANG_MAP.ur;
    return LANG_MAP.ar;
  }

  // Vietnamese distinctive diacritics
  if (/[ăâđêôơưĂÂĐÊÔƠƯ]|[àáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i.test(sample)) {
    if (/[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỷỹỵ]/i.test(sample)) {
      return LANG_MAP.vi;
    }
  }

  // Latin-script scoring
  const tokens = sample
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

  let bestCode = 'en';
  let bestScore = 0;

  for (const [code, hints] of Object.entries(LATIN_HINTS)) {
    let score = 0;
    for (const token of tokens) {
      if (hints.includes(token)) score += 2;
    }
    if (code === 'es' && /[ñ¿¡áéíóú]/i.test(sample)) score += 2;
    if (code === 'pt' && /[ãõç]/i.test(sample)) score += 2;
    if (code === 'fr' && /[àâçèéêëîïôùûüœ]/i.test(sample)) score += 1.5;
    if (code === 'de' && /[äöüß]/i.test(sample)) score += 2;
    if (code === 'tr' && /[ğışöüç]/i.test(sample)) score += 2;
    if (code === 'pl' && /[ąćęłńóśźż]/i.test(sample)) score += 2;

    if (score > bestScore) {
      bestScore = score;
      bestCode = code;
    }
  }

  return bestScore >= 2 ? LANG_MAP[bestCode] : LANG_MAP.en;
}
