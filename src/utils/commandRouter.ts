import { KhutbahConfig, PptLanguage, ReminderRepeat, StudioToolType } from '../types';
import { containsBlockedContent } from './contentFilter';
import { parseReminderCommand } from './reminderEngine';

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

  // Allow short casual Desi/English tokens ("h", "q", "k", "ok", "hn", "ha", "ois")
  if (lettersOnly.length < 7) return false;

  // Single repeated character spam like "aaaaaaaaaa" or "zzzzzzzz"
  if (/^(.)\1+$/i.test(lettersOnly)) return true;

  // Long random consonant mash with zero vowels like "bcdfghjklmnp"
  const words = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
  if (
    words.length === 1 &&
    words[0].replace(/[^a-z]/g, '').length >= 8 &&
    !/[aeiouy]/.test(words[0])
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
  | {
      type: 'ai_song_open';
      referenceSong: string;
      topic: string;
      autoGenerate: boolean;
    }
  | { type: 'song_search'; query: string }
  | { type: 'ml_open' }
  | {
      type: 'studio_open';
      tool: StudioToolType;
      topic: string;
      autoGenerate: boolean;
      khutbahType?: KhutbahConfig['khutbahType'];
    }
  | { type: 'owner_open' }
  | { type: 'game_open' }
  | {
      type: 'alfiyyah_open';
      query: string;
      part?: 1 | 2 | 3 | 4 | 'auto';
      pageNumber?: number;
      autoTeach: boolean;
    }
  | {
      type: 'film_open';
      story: string;
      openTab: 'film' | 'camera';
      autoGenerate: boolean;
    }
  | { type: 'video_editor_open'; initialCommand: string }
  | {
      type: 'ppt_open';
      instruction: string;
      slideCount?: number;
      language?: PptLanguage;
      autoGenerate: boolean;
      initialAction?: 'edit' | 'present' | 'share';
    }
  | { type: 'reminder_open' }
  | { type: 'reminder_add'; title: string; dueAtMs: number | null; repeat: ReminderRepeat }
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

  // Kaam Reminders & Alarm commands (e.g. "5 min baad dawai khana ka reminder lagao", "reminder kholo")
  if (
    /\b(reminder|reminders|remainder|remindar|alarm|alarms|alram|alramm|yaad dilao|yaad dila do|yaad dilana|yaad dila dena|yad dilao|remind me|remind)\b/.test(
      q
    )
  ) {
    const wantsOpenOnly =
      /\b(kholo|khol|open|dikhao|dikha|list|show|dekho|dekhna|check)\b/.test(q) &&
      !/\b(\d|baje|bje|am|pm|min|mint|ghante|ghanta|hour|kal|tomorrow|roz|daily|baad|bad)\b/.test(q);
    if (wantsOpenOnly) {
      return { type: 'reminder_open' };
    }
    const parsedRem = parseReminderCommand(raw);
    if (parsedRem.title || parsedRem.dueAtMs !== null) {
      return {
        type: 'reminder_add',
        title: parsedRem.title,
        dueAtMs: parsedRem.dueAtMs,
        repeat: parsedRem.repeat,
      };
    }
    return { type: 'reminder_open' };
  }

  if (has('yaad rakho', 'yaad rakh', 'yad rakho', 'yad rakh', 'remember', 'note kar', 'note down', 'likh lo')) {
    const noteText = raw
      .replace(
        /^(hassaan\s*,?\s*|smart zone\s*,?\s*)?(please\s+|zara\s+)?(yaad rakho|yaad rakhna|yaad rakh|yad rakho|yad rakh|remember|note kar lo|note karo|note kar|note down|likh lo)\s*(ki|ke|that|:|-)?\s*/i,
        ''
      )
      .trim();
    return { type: 'add_note', noteText };
  }

  if (has('kya yaad', 'yaad hai', 'yad hai', 'meri notes', 'mere notes', 'my notes', 'notes dikhao')) {
    return { type: 'list_notes' };
  }

  if (has('kitne baje', 'kitna baja', 'time kya', 'tyme', 'samay', 'waqt', 'टाइम', 'समय') && q.split(' ').length <= 7) {
    return { type: 'time' };
  }

  if (
    has('aaj ki date', 'aaj tarikh', 'tarikh', 'tareekh', 'tarik', 'तारीख', 'kaun sa din', 'konsa din', 'which day', 'what day', 'aaj ka din') &&
    q.split(' ').length <= 7
  ) {
    return { type: 'date' };
  }

  if (q.split(' ').length <= 3 && /\b(hi|hello|helo|hlo|hey|hii|salam|assalam|kaise ho|kese ho|kya haal)\b/.test(q)) {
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

  // Animated Fort Conquest War Game (200 Kills) intent
  const isCodingOrTutorialQuestion = /\b(code|python|javascript|html|css|react|kaise banaye|how to make|tutorial)\b/.test(
    q
  );
  if (
    !isCodingOrTutorialQuestion &&
    (/\b(war game|jang game|jung game|fort conquest|fort game|fort war|battle game|fighting game|game khel|game khlene|game khelna|khlene ka game|200 kill|200 kills)\b/.test(
      q
    ) ||
      (/\b(game|khel|khelna|khlene|time pass|timepass)\b/.test(q) &&
        /\b(jang|jung|fort|fatah|fatha|war|battle|talwar|teer|tirse|tir|ghoda|horse|army|kill|kholo|open|start|chalu|chalao|play)\b/.test(
          q
        )) ||
      (/\b(fort|fatah|fatha|talwar|tirse)\b/.test(q) &&
        /\b(jang|jung|war|200|team|kill|zinda|respawn|horse|ghoda)\b/.test(q)))
  ) {
    return { type: 'game_open' };
  }

  // Alfiyyah Ibn Malik / Sharh Ibn 'Aqil Exam Ustad intent
  const hasAlfiyyahCue =
    /\b(alfiya|alfiyyah|alfiyyat|ibn aqil|ibne aqil|ibn aqeel|ibn malik|sharh ibn|minhat al-?jalil|minhatul jalil|khulasah)\b/i.test(
      q
    ) ||
    /(?:ألفية|ابن\s*عقيل|ابن\s*مالك|منحة\s*الجليل)/.test(raw) ||
    (/\b(kalamuna|qala muhammad|akaluni|shawahid|shahid|tarkib|irab|i'rab|nahw|bab al-|bab ul-)\b/i.test(
      q
    ) &&
      /\b(bayt|sher|syri|shayri|shair|padha|padhao|padhana|samjha|shakk|shak|exam|kitab|book|tarkib|kholo|open)\b/i.test(
        q
      ));

  if (!isCodingOrTutorialQuestion && hasAlfiyyahCue) {
    const partMatch = q.match(/\b(?:jild|part|vol|volume|bhag)\s*([1-4])\b/i);
    const pageMatch = q.match(/\b(?:page|pg|safha|safa)\s*(?:no\.?|number)?\s*(\d{1,3})\b/i);
    const part = partMatch ? (Number(partMatch[1]) as 1 | 2 | 3 | 4) : 'auto';
    const pageNumber = pageMatch ? Number(pageMatch[1]) : undefined;

    const isJustOpening =
      /^(?:open|kholo|start|launch|chalu|dikhao)\b/i.test(q) &&
      q.split(/\s+/).length <= 6 &&
      !pageNumber &&
      !/[\u0600-\u06FF]/.test(raw);

    return {
      type: 'alfiyyah_open',
      query: isJustOpening ? '' : raw,
      part,
      pageNumber,
      autoTeach: Boolean(!isJustOpening && (pageNumber || /[\u0600-\u06FF]/.test(raw) || raw.length > 22)),
    };
  }

  // Slideshow & PPT Maker intent (e.g. "AI par 8 slide ki ppt banao", "slideshow kholo")
  const hasExplicitVideoEditorCue =
    /\b(video editor|video editing|video edit|edit video|chroma key|green screen|video trim|video cut|slide transition|timeline editor)\b/.test(
      q
    );
  const hasPptCue =
    /\b(ppt|pptx|powerpoint|power point|slideshow|slides?\s*show|presentation|presentasion|slide deck|pitch deck)\b/.test(
      q
    ) ||
    (/\b(slide|slides|slids?)\b/.test(q) &&
      /\b(banao|bahane|banane|bhanana|bhana|bnana|create|make|generate|build|ready|taiyar|tayyar|kholo|open|start|chalu|chalao|maker|studio|chahiye|do|de|dena|show|dikhao|share|bhejo|present|likho)\b/.test(
        q
      ));

  if (!isCodingOrTutorialQuestion && !isEditingPhoto && !hasExplicitVideoEditorCue && hasPptCue) {
    const countMatch = q.match(/\b(\d{1,2})\s*(?:slides?|slide\s*ki|slids?|pages?|page\s*ki|sheets?)\b/i);
    const slideCount = countMatch
      ? Math.max(3, Math.min(20, Number(countMatch[1])))
      : undefined;

    let language: PptLanguage | undefined;
    if (/[\u0600-\u06FF]/.test(raw)) {
      language = /\b(urdu|اردو|ہے|ہیں|کا|کی|کے)\b/.test(raw) ? 'urdu' : 'arabic';
    } else if (/[\u0900-\u097F]/.test(raw)) {
      language = 'hindi';
    } else if (/\b(in english|english mein|english me|angrezi)\b/.test(q)) {
      language = 'english';
    } else if (/\b(in hindi|hindi mein|hindi me)\b/.test(q)) {
      language = 'hindi';
    } else if (/\b(in urdu|urdu mein|urdu me)\b/.test(q)) {
      language = 'urdu';
    } else if (/\b(in arabic|arabic mein|arbi mein|arbi me)\b/.test(q)) {
      language = 'arabic';
    } else if (/\bhinglish\b/.test(q)) {
      language = 'hinglish';
    }

    const strippedTopic = raw
      .replace(/\b\d{1,2}\s*(?:slides?|slids?|pages?|sheets?)\b/gi, ' ')
      .replace(
        /\b(ppt|pptx|powerpoint|power point|slideshow|slides?\s*show|slides?|slids?|presentation|presentasion|deck|maker|studio|banao|bahane|banane|bhanana|bhana|bnana|create|make|generate|build|kholo|open|start|chalu|chalao|show|dikhao|present|play|share|bhejo|send|link|please|plz|zara|mere liye|mujhe|meri|mera|last|saved|ek|a|an|the|ka|ki|ke|ko|par|pe|mein|me|on|about|for|in|karo|karna|do|de|dena|english|hindi|hinglish|urdu|arabic)\b/gi,
        ' '
      )
      .replace(/\s+/g, ' ')
      .trim();

    const isJustOpening =
      strippedTopic.length < 3 ||
      (/^(?:open|kholo|start|launch|chalu|dikhao|show|share|present|play)\b/i.test(q) && q.split(/\s+/).length <= 5 && !slideCount);

    let initialAction: 'edit' | 'present' | 'share' = 'edit';
    if (isJustOpening) {
      if (/\b(share|bhejo|send|link)\b/.test(q)) {
        initialAction = 'share';
      } else if (/\b(show|chalao|dikhao|present|play|run)\b/.test(q)) {
        initialAction = 'present';
      }
    }

    return {
      type: 'ppt_open',
      instruction: isJustOpening ? '' : raw.trim(),
      slideCount,
      language,
      autoGenerate: !isJustOpening && strippedTopic.length >= 3,
      initialAction,
    };
  }

  // Pro Video Editor (Multi-track NLE) intent — keep Kahani/Animated Film separate
  const hasVideoEditorCue =
    /\b(video editor|video editing|edit video|video edit|video cut|video trim|clip edit|reels edit|timeline editor|chroma key|green screen|color grading|lut|video speed|slow motion|video transition|subtitle editor|voiceover editor|video export|mukammal video)\b/.test(
      q
    ) ||
    (/\b(video|clip|reel|reels|footage)\b/.test(q) &&
      /\b(edit|editing|trim|cut|split|merge|jod|crop|speed|slow|fast|reverse|transition|subtitle|watermark|lut|chroma|timeline|export|dub|filter)\b/.test(
        q
      ) &&
      !/\b(kahani|khani|story|animated|cartoon)\b/.test(q));

  if (!isCodingOrTutorialQuestion && !isEditingPhoto && hasVideoEditorCue) {
    return { type: 'video_editor_open', initialCommand: raw.trim() };
  }

  // Animated Film & Live Camera Studio intent
  const hasLiveCameraCue =
    /\b(live camera|camera studio|camera fx|camera filter|selfie camera|camera kholo|camera on|live cam|photo khicho)\b/.test(
      q
    );
  if (!isCodingOrTutorialQuestion && hasLiveCameraCue) {
    return {
      type: 'film_open',
      story: '',
      openTab: 'camera',
      autoGenerate: false,
    };
  }

  const hasFilmStudioCue =
    /\b(animated video|animated film|animation video|cartoon video|cartoon film|kahani video|kahani par video|story video|story film|film banao|movie banao|film studio)\b/.test(
      q
    ) ||
    (/\b(kahani|khani|story|character|cerctor|cartoon|animated|animation)\b/.test(q) &&
      /\b(video|film|movie|banao|bhana|bhanana|hanao|bna|edit)\b/.test(q));

  if (!isCodingOrTutorialQuestion && !isEditingPhoto && hasFilmStudioCue) {
    const cleanedStory = raw
      .replace(
        /\b(mere liye|please|plz|zara|animated video|animated film|animation video|cartoon video|cartoon film|film studio|par|pe|uppar|upar|edit karke|banao|bhana|bhanana|bna|hanao|bhnana|video|film|movie|kholo|open|start|chalu|chalao)\b/gi,
        ' '
      )
      .replace(/\s+/g, ' ')
      .trim();

    return {
      type: 'film_open',
      story: cleanedStory.length > 15 ? raw.trim() : '',
      openTab: 'film',
      autoGenerate: cleanedStory.length > 15,
    };
  }

  // Academic Paper, Thesis, Project Analyzer & Book Studio intent
  const isAskingExplanationNotCreation =
    /\b(kya hota|kya hoti|what is|kaise check|how to check|meaning of|matlab kya)\b/.test(q) &&
    !/\b(banao|bhanane|bnana|banane|likho|likhne|create|make|write|generate|analyze|analyse|nalize|review|kholo|open|studio)\b/.test(q);

  if (!isAskingExplanationNotCreation) {
    const extractStudioTopic = (stripRe: RegExp): string => {
      return raw
        .replace(stripRe, ' ')
        .replace(
          /\b(mere liye|humare liye|hamare liye|please|plz|zara|banao|bhanane|bnana|banane|bhanana|bhana|likho|likhne|karo|karna|kar do|karne ka|ka|ki|ke|par|pe|mein|me|for|on|about|create|make|write|generate|analyze|analyse|nalize|review|open|kholo|studio|arabic|arbi|arbic|language|urdu|hinglish|english|islamic|bhetrin|behtarin|achha|ache|acha|se|dena|do)\b/gi,
          ' '
        )
        .replace(/\s+/g, ' ')
        .trim();
    };

    // Islamic Khutbah Studio intent (Jumma, Eid-ul-Fitr, Eid-ul-Adha, Nikah, Ramadan, Hijri Months/Days)
    const hasKhutbahWord = /\b(khutba|khutbah|khutaba|khotba|khutbe|khutbay)\b/.test(q);
    const hasKhutbahOccasionAndAction =
      /\b(jumma|jummah|jumuah|eid|eidul|eid-ul|nikah|nikaah)\b/.test(q) &&
      /\b(banao|bhanane|bhanana|bnana|banane|likho|likhne|taiyar|tayyar|chahiye|do|de|dena|create|make|write|generate|read|padhna|kholo|open|bayan)\b/.test(
        q
      );

    if (hasKhutbahWord || hasKhutbahOccasionAndAction) {
      let khutbahType: KhutbahConfig['khutbahType'] = 'jumuah';
      if (/\b(adha|azha|bakrid|qurbani|zilhijja|dhul.?hijjah)\b/.test(q)) {
        khutbahType = 'eid_adha';
      } else if (/\b(fitr|meethi eid|shawwal)\b/.test(q)) {
        khutbahType = 'eid_fitr';
      } else if (/\b(nikah|nikaah|shadi|shaadi)\b/.test(q)) {
        khutbahType = 'nikah';
      } else if (/\b(ramadan|ramzan|taraweeh|qadr|shab-e-qadr|ashra)\b/.test(q)) {
        khutbahType = 'ramadan';
      } else if (/\b(muharram|ashura|rabi|rajab|shaban|sha'ban|safar|mahina|mahine|mheni|hijri|din|dino)\b/.test(q) && !/\b(jumma|jummah|jumuah)\b/.test(q)) {
        khutbahType = 'special';
      }

      const topic = extractStudioTopic(
        /\b(khutba|khutbah|khutaba|khotba|khutbe|khutbay|jumma|jummah|jumuah|eid-ul-fitr|eid-ul-adha|eidul|eid|nikah|nikaah|bayan)\b/gi
      );

      return {
        type: 'studio_open',
        tool: 'khutbah',
        khutbahType,
        topic,
        autoGenerate: true,
      };
    }

    if (
      /\b(question paper|qustion paper|exam paper|model paper|sample paper|test paper|prashn patra)\b/.test(q)
    ) {
      const topic = extractStudioTopic(
        /\b(question paper|qustion paper|exam paper|model paper|sample paper|test paper|prashn patra)\b/gi
      );
      return { type: 'studio_open', tool: 'question_paper', topic, autoGenerate: Boolean(topic) };
    }

    if (/\b(thesis|thises|theses|dissertation|research paper)\b/.test(q)) {
      const topic = extractStudioTopic(
        /\b(thesis|thises|theses|dissertation|research paper)\b/gi
      );
      return { type: 'studio_open', tool: 'thesis', topic, autoGenerate: Boolean(topic) };
    }

    if (
      /\b(project analyze|project analyse|project nalize|analyze project|analyse project|nalize project|project review)\b/.test(q) ||
      (/\b(project|projct)\b/.test(q) && /\b(nalize|analyze|analyse|check|review|audit|viva)\b/.test(q))
    ) {
      const topic = extractStudioTopic(
        /\b(project|projct|analyze|analyse|nalize|review|audit|viva)\b/gi
      );
      return { type: 'studio_open', tool: 'project_analyze', topic, autoGenerate: false };
    }

    if (
      /\b(book|ebook|e-book|kitab|kitaab)\b/.test(q) &&
      /\b(banao|bhanane|bnana|banane|likho|likhne|create|write|make|ready|kholo|open|studio|author)\b/.test(q)
    ) {
      const topic = extractStudioTopic(/\b(book|ebook|e-book|kitab|kitaab|creator|author)\b/gi);
      return { type: 'studio_open', tool: 'book', topic, autoGenerate: Boolean(topic) };
    }

    if (/\b(paper & book|book studio|study studio|lab report|ppt outline|slide outline)\b/.test(q)) {
      const topic = extractStudioTopic(
        /\b(paper & book|book studio|study studio|lab report|ppt outline|slide outline)\b/gi
      );
      return {
        type: 'studio_open',
        tool: 'study_extra',
        topic,
        autoGenerate: Boolean(topic) && !/\b(studio|paper & book)\b/.test(q),
      };
    }
  }

  const isConversationalQuestion =
    raw.includes('?') ||
    /\b(kya|kyaa|kyu|kyun|kyon|kaise|kese|kysa|kaun|kon|konsa|kaunsa|kahan|kaha|kha|kab|kb|kitna|kitne|kitni|kisne|kisko|kiske|matlab|matlb|samjhao|smjhao|samjha|explain|define|difference|fark|fayda|nuksan|batao|btao|btana|batana|btaiye|likho|likh|translate|meaning|what|why|how|who|when|where|which|tell me|write|suggest|idea|tips|tarika|tareeka|recipe|code|error|fix|solve|problem|help|madad|story|kahani|kavita|shayari|joke|chutkula|malum|maloom)\b/.test(
      q
    );

  // Suno-Style AI Song & Tune Generator intent (e.g. "Kesariya ki tune me Dosti par gana banao")
  const hasSongNoun = /\b(gana|gaana|gane|gaane|song|songs|music|geet|track|rap)\b/.test(q);
  const hasMakeVerb = /\b(banao|bhana|bhanana|bhanane|bnana|banane|bana|create|make|generate|compose|likho|likh)\b/.test(q);
  const hasTuneOrSunoCue = /\b(suno|tune|tuin|dhun|tarz|beat|style|music ke saath|music ke satt|ki tarah|ki tarha)\b/.test(q);

  if ((hasSongNoun && hasMakeVerb) || (hasTuneOrSunoCue && (hasMakeVerb || hasSongNoun))) {
    let referenceSong = '';
    let topic = '';

    // Pattern: "<ref> ki/ke tune/dhun/style/music me/mein <topic> par/ka gana banao"
    const tuneMatch = raw.match(
      /^(.*?)\s+(?:ki|ke|ka)\s+(?:tune|tuin|dhun|tarz|beat|music|style)\s+(?:me|mein|pe|par)\s+(.+)$/i
    );
    if (tuneMatch) {
      referenceSong = tuneMatch[1]
        .replace(/^(please|plz|zara|mujhe|ek|naya|new)\s+/gi, '')
        .trim();
      topic = tuneMatch[2]
        .replace(
          /\b(par|pe|ka|ki|ke|gana|gaana|song|songs|music|banao|bhana|bhanana|bnana|banane|likho|create|make|generate|bana|do|dena|de)\b/gi,
          ' '
        )
        .replace(/\s+/g, ' ')
        .trim();
    } else {
      topic = raw
        .replace(
          /\b(suno|app|ki tarah|ki tarha|tune|tuin|dhun|tarz|gana|gaana|song|songs|music|banao|bhana|bhanana|bnana|banane|bana|create|make|generate|compose|likho|par|pe|mein|me|ka|ki|ke|ek|naya|new|please|plz|zara)\b/gi,
          ' '
        )
        .replace(/\s+/g, ' ')
        .trim();
    }

    return {
      type: 'ai_song_open',
      referenceSong,
      topic,
      autoGenerate: Boolean(topic),
    };
  }

  // Global Song / Music Search intent — skip when user is asking a question ABOUT music/lyrics/writing
  const hasMusicKeyword =
    /\b(gana|gaana|gane|gaane|song|songs|music|geet|sangeet|track|album|remix|lofi|qawwali|naat|bhajan|गाना|गाने|गीत|संगीत)\b/.test(
      q
    );
  const hasPlayVerb = /\b(play|sunao|suna do|sunna|bajao|baja do|baja|chala do|chalao|lagao|laga do)\b/.test(q);
  const isAskingAboutSong =
    isConversationalQuestion &&
    !/\b(bajao|baja do|sunao|suna do|lagao|laga do|play)\b/.test(q);
  const isJustOpenSpotifyOrYT =
    q.split(' ').length <= 3 &&
    /\b(spotify|youtube|yt|gaana|jiosaavn)\b/.test(q) &&
    /\b(kholo|open|on|launch|start)\b/.test(q);

  if (
    !isAskingAboutSong &&
    (hasMusicKeyword || (hasPlayVerb && !/\b(video|movie|film|trailer|game)\b/.test(q))) &&
    !isJustOpenSpotifyOrYT
  ) {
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
    /\b(do|dena|likho|likh|chahiye|bhejo|batao|btao|write|give|send|de)\b/.test(q)
  ) {
    return { type: 'article', prompt: raw };
  }

  // Video link shortcut — only when user explicitly asks to search/watch/open a video
  if (
    /\b(video|vidio|clip|trailer|movie|film)\b/.test(q) &&
    !isConversationalQuestion &&
    (_ex || /\b(dikhao|dekho|watch|youtube|yt)\b/.test(q))
  ) {
    const query = clean(q.replace(/\b(video|vidio|clip)\b/g, ' ')) || q;
    return {
      type: 'open_url',
      url: SRCH.youtube + encodeURIComponent(query),
      replyText: `YouTube par "${query}" ke videos mil jayenge 🎬 Neeche button dabakar dekhein:`,
      siteName: 'YouTube',
      buttonLabel: `YouTube par "${query}" dekhein`,
    };
  }

  // News link shortcut — ONLY when user asks to open Google News site/page, let AI answer actual news questions via Google Search
  if (/\b(google news|news site|news website|news page)\b/.test(q) && _op) {
    const topic = clean(
      q.replace(/\b(news|khabar|khabrein|samachar|headlines|site|website|page|google|aaj|ki|ke|today|latest|taaza)\b/g, ' ')
    );
    const url = topic
      ? `https://news.google.com/search?q=${encodeURIComponent(topic)}&hl=hi&gl=IN&ceid=IN:hi`
      : 'https://news.google.com/?hl=hi&gl=IN&ceid=IN:hi';
    const label = topic ? `"${topic}" ki taaza khabrein` : 'Aaj ki taaza khabrein';
    return {
      type: 'open_url',
      url,
      replyText: `${label} dekhne ke liye Google News khol sakte hain 📰`,
      siteName: 'Google News',
      buttonLabel: `${label} padhein`,
    };
  }

  // Route ALL questions & natural chat directly to Gemini AI unless explicit "open site" or "google/youtube par search karo"
  const directSite = findKey(q, SITES);
  const explicitWebSearchCmd =
    /\b(youtube|yt|google|amazon|flipkart|wiki|wikipedia|maps)\s+(par|pe|mein|me)\b/.test(q) && _ex;
  const explicitOpenSiteCmd =
    Boolean(directSite) &&
    _op &&
    !isConversationalQuestion &&
    q.split(' ').length <= 5;

  if (
    !explicitWebSearchCmd &&
    !explicitOpenSiteCmd &&
    (isConversationalQuestion || (!_ex && !_op && !_pl && !(q.split(' ').length <= 3 && directSite)))
  ) {
    return { type: 'ai_chat', prompt: raw };
  }

  const isOpen =
    /\b(kholo|kholna|khol|open|launch|chalu|chalao|chala|start|jao|visit|go to|on kar|on karo|laga do|lagao|dikhao)\b/.test(
      q
    );
  const isSearch =
    /\b(search|serch|sarch|dhundo|dhundho|dhundna|khojo|khoj|find|look up)\b/.test(q);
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
