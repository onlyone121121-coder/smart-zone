import { ActiveView, SavedOfflineSongMeta } from '../types';

type Token =
  | { kind: 'num'; value: number }
  | { kind: 'op'; value: '+' | '-' | '*' | '/' | '%' | '^' }
  | { kind: 'paren'; value: '(' | ')' }
  | { kind: 'fn'; value: 'sqrt' };

function tokenizeMath(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') dotCount += 1;
        if (dotCount > 1) return null;
        numStr += expr[i];
        i += 1;
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) return null;
      tokens.push({ kind: 'num', value: val });
      continue;
    }
    if (expr.slice(i, i + 4).toLowerCase() === 'sqrt') {
      tokens.push({ kind: 'fn', value: 'sqrt' });
      i += 4;
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '%' || ch === '^') {
      tokens.push({ kind: 'op', value: ch });
      i += 1;
      continue;
    }
    if (ch === '(' || ch === ')') {
      tokens.push({ kind: 'paren', value: ch });
      i += 1;
      continue;
    }
    return null;
  }
  return tokens;
}

/**
 * Recursive-descent safe arithmetic evaluator (zero eval / Function).
 */
export function evaluateSafeMath(raw: string): number | null {
  const lowered = raw
    .toLowerCase()
    .replace(/\b(jama|plus|jod|aur)\b/g, '+')
    .replace(/\b(ghata|kam|minus|nikalo)\b/g, '-')
    .replace(/\b(guna|into|times|multiply by)\b/g, '*')
    .replace(/\b(bhag|bhaag|divide|divided by)\b/g, '/');

  const hasMathCue = /[+\-*/^%]|\bsqrt\b/.test(lowered);
  if (!hasMathCue) return null;

  // Handle patterns like "20% of 500" or "500 ka 20%"
  const pctOfMatch = lowered.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of|ka)\s*(\d+(?:\.\d+)?)/i);
  if (pctOfMatch) {
    const pct = Number(pctOfMatch[1]);
    const base = Number(pctOfMatch[2]);
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      return Number(((pct / 100) * base).toFixed(6));
    }
  }
  const reversePctMatch = lowered.match(/(\d+(?:\.\d+)?)\s*ka\s*(\d+(?:\.\d+)?)\s*%/i);
  if (reversePctMatch) {
    const base = Number(reversePctMatch[1]);
    const pct = Number(reversePctMatch[2]);
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      return Number(((pct / 100) * base).toFixed(6));
    }
  }

  // Strip Hinglish/English filler words around pure arithmetic expressions
  const stripped = lowered
    .replace(/\b(calculate|calc|solve|math|ye|yah|what is|how much|kitna|kitne|hoga|hoti|hota|equals|equal|to|batao|btao|karo)\b/g, ' ')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[=?]/g, ' ')
    .trim();

  if (!stripped || !/[0-9]/.test(stripped) || !/[+\-*/^%]|sqrt/.test(stripped)) {
    return null;
  }

  const tokens = tokenizeMath(stripped);
  if (!tokens || tokens.length === 0) return null;

  let pos = 0;

  const peek = (): Token | undefined => tokens[pos];
  const consume = (): Token | undefined => {
    const t = tokens[pos];
    pos += 1;
    return t;
  };

  function parseExpression(): number {
    let left = parseTerm();
    while (true) {
      const t = peek();
      if (t?.kind === 'op' && (t.value === '+' || t.value === '-')) {
        consume();
        const right = parseTerm();
        left = t.value === '+' ? left + right : left - right;
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (true) {
      const t = peek();
      if (t?.kind === 'op' && (t.value === '*' || t.value === '/' || t.value === '%')) {
        consume();
        const right = parsePower();
        if (t.value === '*') left *= right;
        else if (t.value === '/') {
          if (right === 0) throw new Error('Division by zero');
          left /= right;
        } else {
          if (right === 0) throw new Error('Modulo by zero');
          left %= right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    const t = peek();
    if (t?.kind === 'op' && t.value === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    const t = peek();
    if (t?.kind === 'op' && (t.value === '+' || t.value === '-')) {
      consume();
      const val = parseUnary();
      return t.value === '-' ? -val : val;
    }
    if (t?.kind === 'fn' && t.value === 'sqrt') {
      consume();
      const val = parseUnary();
      if (val < 0) throw new Error('Negative sqrt');
      return Math.sqrt(val);
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    const t = consume();
    if (!t) throw new Error('Unexpected end');
    if (t.kind === 'num') return t.value;
    if (t.kind === 'paren' && t.value === '(') {
      const val = parseExpression();
      const close = consume();
      if (!close || close.kind !== 'paren' || close.value !== ')') {
        throw new Error('Missing )');
      }
      return val;
    }
    throw new Error('Unexpected token');
  }

  try {
    const result = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return Number(result.toFixed(6));
  } catch {
    return null;
  }
}

export interface OfflineAssistantReply {
  text: string;
  switchView?: ActiveView;
  playSavedSong?: SavedOfflineSongMeta;
}

function findBestSavedSongMatch(
  rawQuery: string,
  savedSongs: SavedOfflineSongMeta[]
): SavedOfflineSongMeta | undefined {
  if (savedSongs.length === 0) return undefined;
  const tokens = rawQuery
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(
      /\b(offline|saved|gana|gaana|gane|song|songs|music|bajao|play|sunao|chala|do|ka|ki|ke|ko|mera|mere|please|bina|network|internet)\b/g,
      ' '
    )
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  if (tokens.length === 0) return undefined;

  let bestSong: SavedOfflineSongMeta | undefined;
  let bestScore = 0;

  for (const s of savedSongs) {
    const titleLower = s.title.toLowerCase();
    const artistLower = s.artist.toLowerCase();
    const albumLower = (s.album || '').toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (titleLower.includes(tok)) score += 3;
      else if (artistLower.includes(tok)) score += 2;
      else if (albumLower.includes(tok)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestSong = s;
    }
  }

  return bestScore > 0 ? bestSong : undefined;
}

export function buildOfflineAssistantReply(
  rawInput: string,
  savedSongs: SavedOfflineSongMeta[]
): OfflineAssistantReply {
  const mathVal = evaluateSafeMath(rawInput);
  if (mathVal !== null) {
    return {
      text: `Offline Calculator Answer: **${mathVal}** 🧮`,
    };
  }

  const q = rawInput.toLowerCase().trim();
  const isAiSongCreate =
    (/\b(gana|gaana|song|geet|track)\b/.test(q) && /\b(banao|bhana|bnana|create|make|generate|likho)\b/.test(q)) ||
    /\b(suno|tune me|dhun me|tarz me)\b/.test(q);

  if (isAiSongCreate) {
    return {
      text: 'Songs tab mein **AI Song Maker (Suno Style)** khol diya hai 🎹 Offline Mode mein bhi aap apna topic aur reference tune style chunkar instrumental music & chords generate aur play kar sakte hain (AI singer voice ke liye Online Program chunein).',
      switchView: 'songs',
    };
  }

  const isSongCommand = /\b(gana|gaana|gane|song|songs|music|bajao|play|sunao|offline song|saved song)\b/.test(
    q
  );
  const directSavedMatch = findBestSavedSongMatch(q, savedSongs);

  // Offline saved song playback command (or direct match to a saved song title)
  if (isSongCommand || directSavedMatch) {
    if (savedSongs.length === 0) {
      return {
        text: 'Abhi Offline Library mein koi song saved nahi hai 🎵 Aap Songs tab mein jaakar apne PC/Phone se koi bhi `.mp3` / `.m4a` file add kar sakte hain, ya Online Program mein World Songs search karke **Save** button dabaiye.',
        switchView: 'songs',
      };
    }

    if (directSavedMatch) {
      return {
        text: `Offline Library se **"${directSavedMatch.title}"** (${directSavedMatch.artist}) chala raha hu — 100x se 1000x Smooth Booster ke saath bina internet sunein 🎵🔊`,
        playSavedSong: directSavedMatch,
      };
    }

    const specificSearchTokens = q
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(
        /\b(offline|saved|gana|gaana|gane|song|songs|music|bajao|play|sunao|chala|do|ka|ki|ke|ko|mera|mere|please|bina|network|internet|koi|bhi|ek)\b/g,
        ' '
      )
      .split(/\s+/)
      .filter((w) => w.length >= 2);

    if (specificSearchTokens.length > 0) {
      const sampleList = savedSongs
        .slice(0, 4)
        .map((s) => `"${s.title}"`)
        .join(', ');
      return {
        text: `Aapki Offline Saved Library mein yeh gaana abhi saved nahi hai 🎵 Saved songs: ${sampleList}. Inmein se sunne ke liye Songs tab se chunein, ya Online Program mein jaakar naya song Save karein.`,
        switchView: 'songs',
      };
    }

    const chosen = savedSongs[0];
    return {
      text: `Offline Library se **"${chosen.title}"** (${chosen.artist}) chala raha hu — 100x se 1000x Smooth Booster ke saath bina internet sunein 🎵🔊`,
      playSavedSong: chosen,
    };
  }

  if (
    /\b(ppt|pptx|powerpoint|power point|slideshow|slides?\s*show|presentation|presentasion|pitch deck|slide deck)\b/.test(
      q
    ) ||
    (/\b(slide|slides)\b/.test(q) &&
      /\b(banao|bahane|banane|bhanana|create|make|generate|kholo|open|maker|studio)\b/.test(q))
  ) {
    return {
      text: '**Slideshow & PPT Studio** khol diya hai 📊✨ Bina internet bhi aap apne topic aur slide count ke mutabiq PPT bana sakte hain, theme/layout/text edit kar sakte hain, full-screen slideshow chala sakte hain aur asli `.pptx` download kar sakte hain!',
      switchView: 'ppt',
    };
  }

  if (
    /\b(video editor|video editing|edit video|video edit|video trim|video cut|timeline editor|chroma key|green screen|reels edit|mukammal video)\b/.test(
      q
    ) ||
    (/\b(video|clip|reel|footage)\b/.test(q) &&
      /\b(edit|editing|trim|cut|split|crop|speed|slow|reverse|transition|subtitle|lut|chroma|timeline|export)\b/.test(
        q
      ) &&
      !/\b(kahani|khani|story|animated|cartoon)\b/.test(q))
  ) {
    return {
      text: '**Video Editor Pro** khol diya hai 🎞️✂️ Bina internet bhi aap Multi-Track Timeline (Video, Overlay, Text, Audio), Trim/Split, Speed, Reverse, Keyframes, Color Grading LUTs, Chroma Key Green Screen, Audio EQ/BGM, Mic Voiceover aur Full `.webm` Export chala sakte hain!',
      switchView: 'video_editor',
    };
  }

  if (
    /\b(animated video|animated film|animation video|cartoon video|cartoon film|kahani video|kahani par video|story video|story film|film banao|movie banao|live camera|camera studio|camera fx|camera filter|selfie camera|camera kholo|camera on|live cam)\b/.test(
      q
    ) ||
    (/\b(kahani|khani|story|character|cerctor|cartoon|animated|animation)\b/.test(q) &&
      /\b(video|film|movie|banao|bhana|bhanana|hanao|edit)\b/.test(q))
  ) {
    return {
      text: '**Animated Film & Live Camera Studio** khol diya hai 🎬📸 Bina internet bhi aap apni kahani ko multi-scene animated film mein badal sakte hain, characters & scenes edit kar sakte hain, video (.webm) download kar sakte hain, aur Live Camera filters chala sakte hain!',
      switchView: 'film',
    };
  }

  if (/\b(photo|image|tasveer|edit|studio)\b/.test(q)) {
    return {
      text: 'Photo Studio bina internet 100% kaam karta hai 🖼️ Aap Brightness, Contrast, Warmth, Presets, Rotate, Flip aur Caption Overlay sab offline edit aur PNG download kar sakte hain.',
      switchView: 'photo',
    };
  }

  if (/\b(ml|machine learning|neural|kmeans|k-means|automl|regression|rl|q-learning)\b/.test(q)) {
    return {
      text: 'ML Lab ke 4 core engines (Neural Network Playground, Regression/KNN/Tree, K-Means Clustering, CSV AutoML aur Q-Learning RL) bina network 100% offline chalte hain 🧠',
      switchView: 'ml',
    };
  }

  if (
    !/\b(song|gana|music)\b/.test(q) &&
    /\b(war game|fort conquest|fort war|jang|jung|game|khel|fatah|fatha|talwar|200 kill)\b/.test(q)
  ) {
    return {
      text: '**Fort Conquest: 200 Kills War** khol diya hai ⚔️🐎 Yeh animated war game bina internet 100% offline chalta hai! Blue vs Red army, Talwar (1), Teer (2), Haath (3) aur Ghoda/Horse (H) ke saath lado — har warrior kill hone ke baad gate se baar-baar zinda hoga jab tak pehle 200 Kills na ho jayein!',
      switchView: 'game',
    };
  }

  if (
    /\b(alfiya|alfiyyah|alfiyyat|ibn aqil|ibne aqil|ibn aqeel|minhat|nahw|tarkib|shawahid)\b/.test(
      q
    )
  ) {
    return {
      text: '**Alfiyyah Exam Ustad (Sharh Ibn ‘Aqil Part 1–4)** khol diya hai 📖 Offline Mode mein bhi aap chaaron Jild ki PDFs, complete Fihris al-Abwab, core Exam Notes (Tarjama, Tarkib, Ikhtilafat) aur Saved Revision Notes padh sakte hain!',
      switchView: 'alfiyyah',
    };
  }

  if (
    /\b(khutba|khutbah|khutaba|khotba|jumma|jummah|eid|nikah|question paper|qustion paper|exam paper|thesis|thises|project nalize|project analyze|book|kitab|lab report|study studio)\b/.test(
      q
    )
  ) {
    return {
      text: 'Islamic Khutbah & Document Studio khol diya hai 🌙📚 Offline Mode mein aapko Harakat ke saath verified Arabic Khutbah template aur Paper/Thesis/Book templates mil jayenge, jise aap edit, save ya Word/PDF print kar sakte hain (custom AI Khutbah ke liye Online Program chunein).',
      switchView: 'studio',
    };
  }

  if (/\b(note|notes|yaad|yaadein)\b/.test(q)) {
    return {
      text: 'Aapki saari Yaadein / Notes offline saved rehti hain 📝 Kuch naya save karne ke liye likho `"yaad rakho ..."` ya Yaadein tab kholein.',
      switchView: 'notes',
    };
  }

  if (/\b(thanks|thank you|shukriya|dhanyawad|thx|badiya|mast|shabash)\b/.test(q)) {
    return {
      text: 'Aapka bahut shukriya! 😊 Koi bhi aur madad chahiye ho to bina jhijhak boliye.',
    };
  }

  if (/\b(kaise ho|kese ho|kya haal|how are you|sab thik|theek ho)\b/.test(q)) {
    return {
      text: 'Main ekdum mast hu! 😄 Aap sunaiye, aaj main aapki kya madad karu?',
    };
  }

  if (/\b(kaun ho|who are you|tumhara naam|your name|kya kar sakte)\b/.test(q)) {
    return {
      text: 'Main **Smart Zone** hu — aapka Desi-Hinglish AI aur ML assistant! 🤖 Offline mein main Saved Songs, Calculator, Yaadein, Photo Studio aur ML Lab chalata hu; aur Online Mode mein har sawal ka live jawab aur World Songs deta hu.',
    };
  }

  if (/\b(help|madad|offline|kya kya|features|kaam|program)\b/.test(q)) {
    return {
      text:
        'Aap abhi **Offline Program** mein hain (bina internet mode) 📴 Yahan yeh sab 100% offline chalta hai:\n' +
        '1. **Alfiyyah Exam Ustad** (Sharh Ibn Aqil Part 1–4 Books, Fihris & Saved Revision)\n' +
        '2. **Fort Conquest War Game** (200 Kills, Talwar/Teer/Haath/Horse, Auto-Respawn)\n' +
        '3. **Saved Songs + Local Audio Player** (100x–1000x Smooth Sound Booster)\n' +
        '4. **Paper & Book Studio** (Saved Drafts, Offline Templates & Print/Word Export)\n' +
        '5. **ML Lab** (Neural Net, Regression, K-Means, CSV AutoML, Q-Learning RL)\n' +
        '6. **Photo Studio** (Filters, Presets, Rotate/Flip, Text Watermark, PNG Export)\n' +
        '7. **Offline Math Calculator** (jaise `250 guna 4`, `20% of 500`, `250 * 4`)\n' +
        '8. **Yaadein (Notes) & Purani Chat History**\n' +
        '9. **Animated Film & Live Camera Studio** (Kahani se poori Cartoon/3D Film + Live Cam FX)\n' +
        '10. **Video Editor Pro** (Multi-track Timeline, Trim/Split, Chroma Key, LUTs, Audio EQ, Subtitles & .webm Export)\n' +
        '11. **Slideshow & PPT Studio** (Command se PPT Generation, 10 Layouts, 8 Themes, Slideshow Presenter & `.pptx` Export)',
    };
  }

  return {
    text:
      'Abhi **Offline Program** chalu hai (bina network mode) 📴\n' +
      'Har tarah ke sawal, typing mistakes, voice chatting aur taaza GK/live answers ke liye upar se **Online Program** chunein — wahan main aapko har sawal ka turant perfect jawab dunga!\n\n' +
      'Offline mein abhi aap **Animated Film & Live Camera**, **War Game (Fort Conquest)**, **Saved Songs**, **Offline Math (`25 guna 4` / `20% of 500`)**, **Yaadein (`yaad rakho ...`)**, **Photo Studio** aur **ML Lab** bina internet chala sakte hain.',
  };
}
