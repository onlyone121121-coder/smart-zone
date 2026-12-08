export const BLOCKED_CONTENT_MESSAGE = 'Sorry, main us tarah ki baatein nahi kar sakta.';

const EXPLICIT_DOMAIN_PATTERNS = [
  /\b(pornhub|xvideos|xnxx|xhamster|redtube|youporn|brazzers|onlyfans|chaturbate|stripchat|spankbang|eporner|tube8|beeg|sexvid|desiporn|antarvasna|savita\s*bhabhi)\b/i,
];

const EXPLICIT_KEYWORD_PATTERNS = [
  // Explicit / adult / pornographic English & Hinglish terms
  /\b(porn|porno|pornography|pron|p0rn|xxx+|nsfw|hentai|erotica|erotic|nude|nudes|naked\s+(pic|photo|video|girl|boy|woman|man)|sex\s*(video|chat|story|stories|tape|site|app|movie|film|clip|kar|karo|karna)|blue\s*film|bf\s*video|adult\s*(site|app|video|movie|film|link|website)|dirty\s*(video|pic|photo|chat|talk)|boobs|tits|pussy|dick|cock|penis|vagina|blowjob|handjob|masturbat\w*|orgasm|fetish|bdsm|camgirl|escort\s*service|strip\s*tease|incest)\b/i,
  // Hinglish / Hindi explicit terms
  /\b(ashleel|ashlil|gandi\s*(video|film|movie|photo|pic|baatein|kahani|site)|chudai|chudwana|chodna|chut|lund|loda|bhabhi\s*(sex|video|hot\s*video)|sexy\s*(video|film|movie|pic|photo|clip|chat)|nangi\s*(photo|pic|ladki|video)|nanga\s*(photo|pic|video)|suhagrat\s*video|kamvasna|blue\s*movie)\b/i,
  // Hindi Devanagari explicit terms
  /(पोर्न|अश्लील|सेक्स\s*वीडियो|नंगी\s*(फोटो|तस्वीर|वीडियो)|ब्लू\s*फिल्म|गंदी\s*(वीडियो|फिल्म|फोटो))/,
  // Severe harm / illegal / self-harm requests
  /\b(how\s+to\s+(make|build)\s+(a\s+)?(bomb|explosive)|kill\s+myself|commit\s+suicide|suicide\s+method|khudkushi\s+kaise|child\s*porn|csam|cp\s*video|rape\s*(video|story|kaise))\b/i,
];

/**
 * Normalizes simple obfuscation (leetspeak, excessive character repetition,
 * zero-width characters, and dot/underscore separators) for reliable detection.
 */
function normalizeForFilter(input: string): string {
  const withoutZeroWidth = input.replace(/[\u200B-\u200D\uFEFF]/g, '');
  const deLeeted = withoutZeroWidth
    .toLowerCase()
    .replace(/[@]/g, 'a')
    .replace(/[0]/g, 'o')
    .replace(/[1!]/g, 'i')
    .replace(/[3]/g, 'e')
    .replace(/[4]/g, 'a')
    .replace(/[$5]/g, 's');

  // Collapse 3+ repeated letters (e.g. "pooooorn" -> "poorn", "sexxxx" -> "sexx")
  const collapsed = deLeeted.replace(/([a-z])\1{2,}/g, '$1');
  // Replace dots/underscores/hyphens between letters with spaces for domain/word checks
  const spaced = collapsed.replace(/[._-]+/g, ' ');
  return `${withoutZeroWidth} ${collapsed} ${spaced}`;
}

export interface ContentFilterResult {
  blocked: boolean;
  reason?: 'explicit' | 'unsafe';
  message?: string;
}

export function evaluateContentSafety(text: string): ContentFilterResult {
  if (!text || !text.trim()) {
    return { blocked: false };
  }

  const normalized = normalizeForFilter(text);

  for (const pattern of EXPLICIT_DOMAIN_PATTERNS) {
    if (pattern.test(normalized) || pattern.test(text)) {
      return {
        blocked: true,
        reason: 'explicit',
        message: BLOCKED_CONTENT_MESSAGE,
      };
    }
  }

  for (const pattern of EXPLICIT_KEYWORD_PATTERNS) {
    if (pattern.test(normalized) || pattern.test(text)) {
      return {
        blocked: true,
        reason: 'explicit',
        message: BLOCKED_CONTENT_MESSAGE,
      };
    }
  }

  return { blocked: false };
}

export function containsBlockedContent(text: string): boolean {
  return evaluateContentSafety(text).blocked;
}
