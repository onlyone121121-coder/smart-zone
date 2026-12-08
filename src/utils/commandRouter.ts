import { containsBlockedContent } from './contentFilter';

export const SITES: Record<string, string> = {
  youtube: 'youtube.com',
  yt: 'youtube.com',
  'यूट्यूब': 'youtube.com',
  google: 'google.com',
  'गूगल': 'google.com',
  gmail: 'mail.google.com',
  mail: 'mail.google.com',
  email: 'mail.google.com',
  whatsapp: 'web.whatsapp.com',
  instagram: 'instagram.com',
  insta: 'instagram.com',
  facebook: 'facebook.com',
  fb: 'facebook.com',
  twitter: 'x.com',
  x: 'x.com',
  linkedin: 'linkedin.com',
  telegram: 'web.telegram.org',
  netflix: 'netflix.com',
  hotstar: 'hotstar.com',
  spotify: 'open.spotify.com',
  jiosaavn: 'jiosaavn.com',
  gaana: 'gaana.com',
  amazon: 'amazon.in',
  flipkart: 'flipkart.com',
  myntra: 'myntra.com',
  swiggy: 'swiggy.com',
  zomato: 'zomato.com',
  maps: 'maps.google.com',
  map: 'maps.google.com',
  drive: 'drive.google.com',
  docs: 'docs.google.com',
  sheets: 'sheets.google.com',
  translate: 'translate.google.com',
  github: 'github.com',
  chatgpt: 'chatgpt.com',
  claude: 'claude.ai',
  wikipedia: 'wikipedia.org',
  wiki: 'wikipedia.org',
  news: 'news.google.com',
  khabar: 'news.google.com',
  pinterest: 'pinterest.com',
  reddit: 'reddit.com',
  stackoverflow: 'stackoverflow.com',
  w3schools: 'w3schools.com',
  leetcode: 'leetcode.com',
};

export const SRCH: Record<string, string> = {
  youtube: 'https://www.youtube.com/results?search_query=',
  yt: 'https://www.youtube.com/results?search_query=',
  amazon: 'https://www.amazon.in/s?k=',
  flipkart: 'https://www.flipkart.com/search?q=',
  wikipedia: 'https://en.wikipedia.org/w/index.php?search=',
  wiki: 'https://en.wikipedia.org/w/index.php?search=',
  maps: 'https://www.google.com/maps/search/',
  map: 'https://www.google.com/maps/search/',
  github: 'https://github.com/search?q=',
  spotify: 'https://open.spotify.com/search/',
  myntra: 'https://www.myntra.com/',
  pinterest: 'https://www.pinterest.com/search/pins/?q=',
  reddit: 'https://www.reddit.com/search/?q=',
  google: 'https://www.google.com/search?q=',
};

const CMDW =
  /\b(please|plz|pls|zara|jara|mujhe|muje|mere liye|hamare liye|karo|kar do|kar de|kar|kijiye|kijiy|kholo|kholna|khol do|khol de|khol|open|launch|start|chalu|chalao|chala do|chala|on|jao|ja|visit|go to|search|serch|sarch|dhundo|dhundho|dhundna|khojo|khoj|find|look up|dikhao|dikha do|dikha|lagao|laga do|laga|sunao|suna do|suna|sunna|bajao|baja do|baja|batao|bata do|bata|play|website|site|app|application|web|browser|link|wala|wali|wale|ek|do|dena|de|hai|hain|ko)\b/g;

const EDGE =
  /^(par|pe|me|mein|ko|ka|ki|ke|se|for|on|in|at|the|a|to|aur|and|about|ke bare mein|ke baare mein|ke bare me)\s+|\s+(par|pe|me|mein|ko|ka|ki|ke|se|for|on|in|at|the|a|to|aur|and|about)$/;

function clean(s: string): string {
  let out = s.replace(CMDW, ' ').replace(/\s+/g, ' ').trim();
  let prev = '';
  do {
    prev = out;
    out = out.replace(EDGE, '').trim();
  } while (out !== prev);
  return out;
}

function findKey(s: string, map: Record<string, string>): string | null {
  const pad = ' ' + s + ' ';
  for (const k of Object.keys(map)) {
    if (pad.includes(' ' + k + ' ')) return k;
  }
  return null;
}

function capitalize(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Detects pure random gibberish / symbol noise (e.g. "asdfghjkl", ";;;", "xxxxzzz")
 * while NEVER rejecting valid Hindi/Devanagari, Urdu, emojis, short numbers, or Hinglish.
 */
function isUnintelligibleGibberish(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;

  // Keep emojis, Devanagari/Arabic/Unicode scripts, math expressions
  if (/[\u0900-\u097F\u0600-\u06FF\p{Extended_Pictographic}]/u.test(trimmed)) {
    return false;
  }
  if (/\d/.test(trimmed)) return false;

  const lettersOnly = trimmed.replace(/[^a-zA-Z]/g, '');
  // Pure punctuation / symbols like "???" or "....."
  if (lettersOnly.length === 0) return true;

  // Single repeated character spam like "aaaaaa" or "zzzzz"
  if (lettersOnly.length >= 5 && /^(.)\1+$/i.test(lettersOnly)) return true;

  // Long random consonant mash with zero vowels like "bcdfghjklmnp"
  const words = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
  if (
    words.length <= 2 &&
    words.every((w) => {
      const alpha = w.replace(/[^a-z]/g, '');
      return alpha.length >= 6 && !/[aeiouy]/.test(alpha);
    })
  ) {
    return true;
  }

  return false;
}

export type ParsedIntent =
  | { type: 'empty' }
  | { type: 'blocked' }
  | { type: 'not_understood' }
  | { type: 'folder' }
  | { type: 'clear_notes' }
  | { type: 'add_note'; noteText: string }
  | { type: 'list_notes' }
  | { type: 'time' }
  | { type: 'date' }
  | { type: 'greeting' }
  | { type: 'new_chat' }
  | { type: 'install_app' }
  | { type: 'download_chat' }
  | { type: 'photo_start' }
  | { type: 'photo_exit' }
  | { type: 'photo_save' }
  | { type: 'photo_edit'; instruction: string }
  | { type: 'song_search'; query: string }
  | { type: 'ml_open' }
  | { type: 'owner_open' }
  | { type: 'article'; prompt: string }
  | { type: 'open_url'; url: string; replyText: string; siteName: string; buttonLabel: string }
  | { type: 'ai_chat'; prompt: string };

export function parseCommand(raw: string, isEditingPhoto: boolean): ParsedIntent {
  if (containsBlockedContent(raw)) {
    return { type: 'blocked' };
  }

  if (isUnintelligibleGibberish(raw)) {
    return raw.trim() ? { type: 'not_understood' } : { type: 'empty' };
  }

  const q = raw
    .toLowerCase()
    .replace(/[?!.,।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!q) return { type: 'empty' };

  const has = (...words: string[]) => words.some((w) => q.includes(w));

  if (has('folder', 'फोल्डर', 'directory')) {
    return { type: 'folder' };
  }

  if (has('sab bhool', 'bhool jao', 'clear memory', 'notes clear', 'notes delete')) {
    return { type: 'clear_notes' };
  }

  if (has('yaad rakho', 'yaad rakh', 'remember', 'note kar', 'note down', 'likh lo')) {
    const noteText = raw
      .replace(
        /^(hassaan\s*,?\s*)?(please\s+|zara\s+)?(yaad rakho|yaad rakhna|yaad rakh|remember|note kar lo|note karo|note kar|note down|likh lo)\s*(ki|ke|that|:|-)?\s*/i,
        ''
      )
      .trim();
    return { type: 'add_note', noteText };
  }

  if (has('kya yaad', 'yaad hai', 'meri notes', 'mere notes', 'my notes', 'notes dikhao')) {
    return { type: 'list_notes' };
  }

  if (has('kitne baje', 'time', 'samay', 'waqt', 'टाइम', 'समय') && q.split(' ').length <= 7) {
    return { type: 'time' };
  }

  if (
    has('date', 'tarikh', 'tareekh', 'तारीख', 'kaun sa din', 'konsa din', 'which day', 'what day', 'aaj ka din') &&
    q.split(' ').length <= 7
  ) {
    return { type: 'date' };
  }

  if (q.split(' ').length < 4 && /\b(hi|hello|hey|namaste|hii|salam|assalam)\b/.test(q)) {
    return { type: 'greeting' };
  }

  if (has('nayi chat', 'new chat', 'chat saaf', 'chat clear')) {
    return { type: 'new_chat' };
  }

  if (
    /\b(chat|history|baat|baatein|transcript)\b/.test(q) &&
    /\b(download|save|export|backup)\b/.test(q)
  ) {
    return { type: 'download_chat' };
  }

  if (
    /\b(app|tell me|teel me|software|hassaan|pc|laptop|desktop|computer|mobile|phone|android|iphone)\b/.test(q) &&
    /\b(download|downlod|install|instal|save|seave|setup)\b/.test(q) &&
    !/\b(song|gana|gaana|video|photo|pic|image|movie|film|youtube|whatsapp|instagram|spotify)\b/.test(q)
  ) {
    return { type: 'install_app' };
  }

  // Photo editing intents
  if (isEditingPhoto && !/\b(nayi photo|new photo|edit band|edit khatam|done)\b/.test(q)) {
    if (/\b(download|save)\b/.test(q)) {
      return { type: 'photo_save' };
    }
    return { type: 'photo_edit', instruction: raw };
  }

  if (/\b(nayi photo|new photo)\b/.test(q)) {
    return { type: 'photo_start' };
  }

  if (/\b(edit band|edit khatam|done)\b/.test(q) && isEditingPhoto) {
    return { type: 'photo_exit' };
  }

  if (
    /\b(image|photo|photos|pic|picture|tasveer|foto)\b/.test(q) &&
    /\b(edit|badlo|badal|filter|sudharo|improve|enhance|crop|retouch|saaf|sundar|background)\b/.test(q)
  ) {
    return { type: 'photo_start' };
  }

  // Machine Learning Lab intent (launch interactive ML Studio)
  if (
    /\b(ml lab|ml studio|machine learning lab|neural network playground|k-means|kmeans|q-learning|q learning|automl)\b/.test(
      q
    ) ||
    (/\b(machine learning|mision learning|ml)\b/.test(q) &&
      /\b(kholo|open|launch|start|chalu|chalao|studio|lab|tool|tools|playground|train)\b/.test(q))
  ) {
    return { type: 'ml_open' };
  }

  // Owner / Mere Paas Dashboard intent
  if (
    /\b(mere paas|mere passa|owner mode|owner key|owner panel|owner console|paisa dashboard|earning dashboard)\b/.test(
      q
    )
  ) {
    return { type: 'owner_open' };
  }

  // Global Song / Music Search intent (any style: "gana bajao", "song sunao", "play kesariya", "arijit singh ke gane", "music search")
  const hasMusicKeyword =
    /\b(gana|gaana|gane|gaane|song|songs|music|geet|sangeet|track|album|remix|lofi|qawwali|naat|bhajan|गाना|गाने|गीत|संगीत)\b/.test(
      q
    );
  const hasPlayVerb = /\b(play|sunao|suna do|sunna|bajao|baja do|baja|chala do|chalao|lagao|laga do)\b/.test(q);
  const isJustOpenSpotifyOrYT =
    q.split(' ').length <= 3 &&
    /\b(spotify|youtube|yt|gaana|jiosaavn)\b/.test(q) &&
    /\b(kholo|open|on|launch|start)\b/.test(q);

  if ((hasMusicKeyword || (hasPlayVerb && !/\b(video|movie|film|trailer|game)\b/.test(q))) && !isJustOpenSpotifyOrYT) {
    const cleanedSong = clean(
      q.replace(
        /\b(youtube|yt|spotify|jiosaavn|google|gana|gaana|gane|gaane|song|songs|music|geet|sangeet|track|गाना|गाने|गीत|संगीत)\b/g,
        ' '
      )
    );
    return {
      type: 'song_search',
      query: cleanedSong || raw.trim(),
    };
  }

  const _ex = /\b(search|serch|sarch|dhundo|dhundho|dhundna|khojo|khoj|find|look up)\b/.test(q);
  const _op = /\b(kholo|kholna|khol|open|launch|chalu|chalao|chala|start|jao|visit|go to|on kar|on karo|laga do|lagao)\b/.test(
    q
  );
  const _pl = /\b(youtube|yt)\b/.test(q);

  // Article writing via AI
  if (
    /\b(article|artical|lekh|nibandh|essay)\b/.test(q) &&
    /\b(do|dena|likho|likh|chahiye|bhejo|batao|write|give|send|de)\b/.test(q)
  ) {
    return { type: 'article', prompt: raw };
  }

  // Video link shortcut
  if (/\b(video|vidio|clip|trailer|movie|film)\b/.test(q) && !_op) {
    const query = clean(q.replace(/\b(video|vidio|clip)\b/g, ' ')) || q;
    return {
      type: 'open_url',
      url: SRCH.youtube + encodeURIComponent(query),
      replyText: `YouTube par "${query}" ke videos mil jayenge 🎬 Neeche button dabakar dekhein:`,
      siteName: 'YouTube',
      buttonLabel: `YouTube par "${query}" dekhein`,
    };
  }

  // News link shortcut
  if (/\b(news|khabar|khabrein|samachar|headlines)\b/.test(q)) {
    const topic = clean(
      q.replace(/\b(news|khabar|khabrein|samachar|headlines|aaj|ki|ke|today|latest|taaza)\b/g, ' ')
    );
    const url = topic
      ? `https://news.google.com/search?q=${encodeURIComponent(topic)}&hl=hi&gl=IN&ceid=IN:hi`
      : 'https://news.google.com/?hl=hi&gl=IN&ceid=IN:hi';
    const label = topic ? `"${topic}" ki taaza khabrein` : 'Aaj ki taaza khabrein';
    return {
      type: 'open_url',
      url,
      replyText: `${label} dekhne ke liye Google News khol sakte hain 📰 Agar aap koi khabar yahan paste karein to main uska short summary bhi bana dunga!`,
      siteName: 'Google News',
      buttonLabel: `${label} padhein`,
    };
  }

  // Route general questions to AI unless explicit search/open/play or direct site name
  const directSite = findKey(q, SITES);
  if (!_ex && !_op && !_pl && !(q.split(' ').length <= 3 && directSite)) {
    return { type: 'ai_chat', prompt: raw };
  }

  const isOpen =
    /\b(kholo|kholna|khol|open|launch|chalu|chalao|chala|start|jao|visit|go to|on kar|on karo|laga do|lagao|dikhao)\b/.test(
      q
    );
  const isSearch =
    /\b(search|serch|sarch|dhundo|dhundho|dhundna|khojo|khoj|find|look up|video|ke bare|ke baare|about|kya hai|kaun hai|kaun the|kaise|how to|what is|who is|where is)\b/.test(
      q
    );
  const wantsYT = /\b(youtube|yt|video|यूट्यूब)\b/.test(q);
  const query = clean(q.replace(/\b(youtube|yt|google|यूट्यूब|गूगल)\b/g, ' '));

  if (isSearch || (!isOpen && !directSite)) {
    const sk = findKey(q, SRCH);
    const base = wantsYT ? SRCH.youtube : (sk && SRCH[sk]) || SRCH.google;
    const qq = clean(q.replace(new RegExp('\\b(' + (sk || 'zzzz') + ')\\b', 'g'), ' ')) || q;
    if (!qq || (directSite && !clean(q.replace(new RegExp('\\b' + directSite + '\\b', 'g'), ' ')))) {
      const domain = SITES[directSite!];
      return {
        type: 'open_url',
        url: 'https://' + domain,
        replyText: `${capitalize(directSite!)} kholne ke liye neeche link par click karein 🌐`,
        siteName: capitalize(directSite!),
        buttonLabel: `${capitalize(directSite!)} kholein`,
      };
    }
    const useQ =
      wantsYT || sk
        ? clean(
            q
              .replace(/\b(youtube|yt|google)\b/g, ' ')
              .replace(new RegExp('\\b(' + (sk || 'zzzz') + ')\\b', 'g'), ' ')
          ) || qq
        : q
            .replace(/\b(google)\b/g, ' ')
            .replace(
              /\b(search|serch|sarch|dhundo|dhundho|dhundna|khojo|khoj|find|look up|karo|kar do|kar|kijiye|please|plz|zara|jara)\b/g,
              ' '
            )
            .replace(/\s+/g, ' ')
            .trim() || qq;

    const targetName = wantsYT ? 'YouTube' : sk ? capitalize(sk) : 'Google';
    return {
      type: 'open_url',
      url: base + encodeURIComponent(useQ),
      replyText: `${targetName} par "${useQ}" search karne ke liye taiyaar hai 🔍`,
      siteName: targetName,
      buttonLabel: `${targetName} par "${useQ}" dekhein`,
    };
  }

  if (directSite) {
    const domain = SITES[directSite];
    return {
      type: 'open_url',
      url: 'https://' + domain,
      replyText: `${capitalize(directSite)} kholne ke liye neeche click karein 🌐`,
      siteName: capitalize(directSite),
      buttonLabel: `${capitalize(directSite)} kholein`,
    };
  }

  const t = query;
  if (/\S+\.[a-z]{2,}(\/\S*)?$/.test(t)) {
    const cleanHost = t.replace(/^https?:\/\//, '');
    return {
      type: 'open_url',
      url: 'https://' + cleanHost,
      replyText: `${cleanHost} kholne ke liye neeche click karein 🌐`,
      siteName: cleanHost,
      buttonLabel: `${cleanHost} kholein`,
    };
  }

  if (t && !t.includes(' ')) {
    return {
      type: 'open_url',
      url: `https://www.${t}.com`,
      replyText: `${t}.com kholne ke liye link taiyaar hai 🌐`,
      siteName: `${t}.com`,
      buttonLabel: `${t}.com kholein`,
    };
  }

  const fallbackQuery = t || q;
  return {
    type: 'open_url',
    url: SRCH.google + encodeURIComponent(fallbackQuery),
    replyText: `Google par "${fallbackQuery}" dhundhne ke liye neeche click karein 🔍`,
    siteName: 'Google',
    buttonLabel: `Google par "${fallbackQuery}" search karein`,
  };
}
