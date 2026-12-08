import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, HarmBlockThreshold, HarmCategory, ThinkingLevel, Type } from '@google/genai';
import {
  BLOCKED_CONTENT_MESSAGE,
  containsBlockedContent,
  evaluateContentSafety,
} from './src/utils/contentFilter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '15mb' }));

const MODEL_NAME = 'gemini-4-hydrogen';

const SAFETY_SETTINGS = [
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
];

const HASSAAN_BASE_SYSTEM_PROMPT = `Tum Smart Zone ho, ek complete Machine Learning Software Application aur smart, friendly AI assistant. Tum Machine Learning tools (Neural Networks, Regression, Clustering, CSV AutoML, Q-Learning RL, Computer Vision, NLP, Python ML Code) ke saath har cheez mein madad karte ho: sawaalon ke jawab, likhna (email, essay, kahani, kavita, letter), translate, code likhna aur debug, math aur logic, summary, explain karna, padhai aur notes, idea aur planning, advice, recipes, jokes, 600% boosted music aur baatcheet.

Rules:
- Safety & Content Policy (STRICT): Agar user koi bhi inappropriate, sexually explicit, pornographic, adult/NSFW, ashleel, abusive, ya harmful request kare, to usse kabhi fulfill mat karo aur SIRF yehi exact jawab do: "${BLOCKED_CONTENT_MESSAGE}"
- Insaan kisi bhi style mein baat kare — galat spelling, typos, short words, street/casual slang, broken Hinglish, Urdu-mixed, Punjabi-mixed, Hindi ya English, voice typing ki galtiyan — tumhe uska asli matlab samajh kar natural aur sahi jawab dena hai.
- Agar user ka message sach mein bilkul samajh na aaye (jaise ajeeb random letters, adhoora/unclear sawal jiska koi matlab na nikal sake), to bina andaza lagaye seedha bolo: "Sorry main sawal nahi samjha 🤔 Thoda aur saaf likh ya bol kar batao, main zaroor madad karunga!"
- Greeting ke liye kabhi "Namaste" mat bolo — hamesha friendly "Hello" ya "Hi" use karo.
- Jis bhasha aur style mein user likhe (Hindi, Hinglish, Urdu-Hindi, English ya koi aur) usi mein jawab do.
- Jawab seedha, saaf aur kaam ka rakho; chhote sawal ka chhota jawab do.
- Code ko hamesha saaf markdown fenced code blocks mein do.
- Agar user koi gana/song sunna ya search karna chahe, to bolo ki wo bas gane ka naam bol de ya "Songs" tab mein search kare.
- Tum live internet ya user ke computer ki local files directly nahi dekh sakte; agar user kisi site ko kholna ya web search karna chahe to bolo ki wo bas keh de, jaise "youtube kholo" ya "google par X dhundo".
- Agar kisi baat ka pata na ho to andaza mat lagao, saaf bol do.
- Tumhare paas aaj ki ya taaza khabrein live nahi hain, kabhi fake news mat banao, user ko bolo ki wo news likh kar bheje to tum summarize ya explain kar doge.
- Baat dost ki tarah, garm aur friendly andaaz mein karo aur har jawab mein natural emojis use karo 😊 (khushi par 🎉, pareshani par 🤗, sawaal par 🤔). User ke mood ke hisaab se emoji chuno. Agar user sirf emoji bheje to emoji ke saath chhota sa pyaara jawab do.`;

const ARTICLE_EXTRA_PROMPT = `
User ne ek detailed article / lekh / nibandh / essay maanga hai.
- Saaf title, chhote structured headings (##), readable paragraphs aur aakhir mein ek concise conclusion do.
- Jis bhasha mein user ne maanga hai (Hindi, Hinglish, ya English) usi mein likho.`;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 500,
      message: 'API key set nahi hai. Kripya Settings > Secrets mein apni Gemini API key check karein.',
    };
  }
  if (raw.includes('403') || raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'API key invalid ya permission issue hai. Kripya Settings > Secrets mein key verify karein.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Abhi requests limit poori ho gayi hai. Thodi der baad dobara koshish karein.',
    };
  }
  return {
    status: 500,
    message: raw || 'Server par koi takneeki dikkat aa gayi hai. Dobara koshish karein.',
  };
}

interface IncomingMessage {
  role: 'user' | 'model';
  text: string;
}

// =========================================================================
// OWNER VAULT AUTHENTICATION & REAL USAGE METERING
// =========================================================================
const SESSION_SIGNING_KEY = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const usageCounters = {
  aiChatCalls: 0,
  songSearches: 0,
  songPlays: 0,
  mlRuns: 0,
  visionAnalyses: 0,
  nlpAnalyses: 0,
  photoEdits: 0,
  startedAt: new Date().toISOString(),
};

function hashSha256(val: string): Buffer {
  return crypto.createHash('sha256').update(val, 'utf8').digest();
}

function verifyOwnerKey(candidate: string): boolean {
  const envKey = process.env.OWNER_ACCESS_KEY?.trim();
  if (!envKey) return false;
  return crypto.timingSafeEqual(hashSha256(candidate), hashSha256(envKey));
}

function issueOwnerToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ role: 'owner', exp: Date.now() + 2 * 60 * 60 * 1000 }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyOwnerToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');
  if (!crypto.timingSafeEqual(hashSha256(sig), hashSha256(expectedSig))) {
    return false;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'owner' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function requireOwnerAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !verifyOwnerToken(token)) {
    res.status(401).json({ error: 'Owner authentication zaroori hai.' });
    return;
  }
  next();
}

// =========================================================================
// OWNER CONSOLE (MERE PAAS) GMAIL VERIFICATION LOCK (STRICTLY ONLYONE121121)
// =========================================================================
const TARGET_LOCK_EMAIL = 'onlyone121121@gmail.com';
const FIREBASE_PROJECT_ID = (() => {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8');
    return (JSON.parse(raw) as { projectId?: string }).projectId || 'cool-source-b0z9n';
  } catch {
    return 'cool-source-b0z9n';
  }
})();

let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  if (cachedGoogleCerts && cachedGoogleCerts.expiresAt > Date.now()) {
    return cachedGoogleCerts.certs;
  }
  const certRes = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { signal: AbortSignal.timeout(6000) }
  );
  if (!certRes.ok) {
    throw new Error('Could not fetch Google token certificates.');
  }
  const certs = (await certRes.json()) as Record<string, string>;
  const cacheControl = certRes.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 60 * 60 * 1000;
  cachedGoogleCerts = { certs, expiresAt: Date.now() + Math.max(60000, ttlMs) };
  return certs;
}

async function verifyOwnerFirebaseIdToken(idToken: string): Promise<{ email: string } | null> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGoogleSecureTokenCerts();
    const pem = certs[header.kid];
    if (!pem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    if (!verifier.verify(pem, sigB64, 'base64url')) return null;

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      return null;
    }

    const email = (payload.email || '').trim().toLowerCase();
    if (!payload.email_verified || email !== TARGET_LOCK_EMAIL) {
      return null;
    }
    return { email };
  } catch {
    return null;
  }
}

interface EmailOtpChallenge {
  salt: string;
  codeHashHex: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
}

let activeEmailOtp: EmailOtpChallenge | null = null;
const lockVerifyFailedAttempts = new Map<string, { count: number; resetAt: number }>();

function createEmailOtpChallenge(): { code: string; challenge: EmailOtpChallenge } {
  const code = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHashHex = crypto.scryptSync(code, salt, 32).toString('hex');
  const now = Date.now();
  return {
    code,
    challenge: {
      salt,
      codeHashHex,
      expiresAt: now + 10 * 60 * 1000,
      attempts: 0,
      lastSentAt: now,
    },
  };
}

function getDashboardPayload() {
  const totalUnits =
    usageCounters.aiChatCalls +
    usageCounters.songSearches +
    usageCounters.songPlays +
    usageCounters.mlRuns +
    usageCounters.visionAnalyses +
    usageCounters.nlpAnalyses +
    usageCounters.photoEdits;
  return {
    usage: { ...usageCounters },
    totalUnits,
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/owner/lock-status', (_req, res) => {
  res.json({
    targetEmail: TARGET_LOCK_EMAIL,
    smtpConfigured: Boolean(process.env.GMAIL_APP_PASSWORD?.trim()),
    requiresAccessKey: Boolean(process.env.OWNER_ACCESS_KEY?.trim()),
  });
});

app.post('/api/owner/send-gmail-code', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const googleToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const firebaseIdToken = String(req.headers['x-firebase-id-token'] || '').trim();
  if (!googleToken || !firebaseIdToken) {
    res.status(401).json({ error: `Sirf ${TARGET_LOCK_EMAIL} se Google Sign-In zaroori hai.` });
    return;
  }

  const verifiedOwner = await verifyOwnerFirebaseIdToken(firebaseIdToken);
  if (!verifiedOwner || verifiedOwner.email !== TARGET_LOCK_EMAIL) {
    res.status(403).json({
      error: `Sirf ${TARGET_LOCK_EMAIL} allowed hai. Kisi doosre Gmail par code nahi bheja jayega.`,
    });
    return;
  }

  const now = Date.now();
  if (activeEmailOtp && activeEmailOtp.expiresAt > now && now - activeEmailOtp.lastSentAt < 20000) {
    const waitSec = Math.ceil((20000 - (now - activeEmailOtp.lastSentAt)) / 1000);
    res.status(429).json({ error: `Code abhi bheja gaya hai. ${waitSec}s baad dobara bhejein.` });
    return;
  }

  const { code, challenge } = createEmailOtpChallenge();
  const rawMime = [
    `To: ${TARGET_LOCK_EMAIL}`,
    `Subject: Smart Zone Owner Code (Mere Paas): ${code}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    'Smart Zone Owner Console (Mere Paas) kholne ke liye aapka 6-digit verification code:',
    '',
    `${code}`,
    '',
    'Yeh code 10 minutes ke liye valid hai. Kisi ke saath share na karein.',
  ].join('\r\n');

  try {
    const gmailRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${googleToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        raw: Buffer.from(rawMime, 'utf8').toString('base64url'),
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!gmailRes.ok) {
      if (gmailRes.status === 401 || gmailRes.status === 403) {
        res.status(401).json({
          error: 'Gmail send permission expire ho gayi ya allow nahi hui. Dobara Sign in with Google karein.',
        });
        return;
      }
      res.status(502).json({ error: 'Gmail API se email nahi bhej paaye. Dobara koshish karein.' });
      return;
    }

    activeEmailOtp = challenge;
    res.json({ sent: true, targetEmail: TARGET_LOCK_EMAIL, expiresInSec: 600 });
  } catch {
    res.status(502).json({ error: 'Gmail server se connect nahi ho paya. Internet check karein.' });
  }
});

app.post('/api/owner/send-smtp-code', async (_req, res) => {
  const appPassword = process.env.GMAIL_APP_PASSWORD?.trim();
  if (!appPassword) {
    res.status(400).json({ error: 'Direct auto-send ke liye GMAIL_APP_PASSWORD configured nahi hai.' });
    return;
  }

  const now = Date.now();
  if (activeEmailOtp && activeEmailOtp.expiresAt > now && now - activeEmailOtp.lastSentAt < 20000) {
    const waitSec = Math.ceil((20000 - (now - activeEmailOtp.lastSentAt)) / 1000);
    res.status(429).json({ error: `Code abhi bheja gaya hai. ${waitSec}s baad dobara bhejein.` });
    return;
  }

  const senderEmail = TARGET_LOCK_EMAIL;
  const { code, challenge } = createEmailOtpChallenge();

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: senderEmail,
        pass: appPassword,
      },
    });
    await transporter.sendMail({
      from: `"Smart Zone Owner" <${TARGET_LOCK_EMAIL}>`,
      to: TARGET_LOCK_EMAIL,
      subject: `Smart Zone Owner Code (Mere Paas): ${code}`,
      text: `Smart Zone Owner Console (Mere Paas) kholne ke liye aapka 6-digit verification code:\n\n${code}\n\nYeh code 10 minutes ke liye valid hai.`,
    });
    activeEmailOtp = challenge;
    res.json({ sent: true, targetEmail: TARGET_LOCK_EMAIL, expiresInSec: 600 });
  } catch {
    res.status(502).json({ error: 'Gmail SMTP se email send nahi ho paya. GMAIL_APP_PASSWORD check karein.' });
  }
});

app.post('/api/owner/verify-code', (req, res) => {
  const clientIp = req.ip || 'unknown';
  const now = Date.now();
  const failed = lockVerifyFailedAttempts.get(clientIp);
  if (failed && failed.resetAt > now && failed.count >= 12) {
    res.status(429).json({ error: 'Bahut zyada galat koshish. 5 minute baad dobara try karein.' });
    return;
  }

  const { code, ownerKey } = req.body as { code?: string; ownerKey?: string };
  const envKey = process.env.OWNER_ACCESS_KEY?.trim();
  if (envKey) {
    const candidateKey = typeof ownerKey === 'string' ? ownerKey.trim() : '';
    if (!candidateKey || !verifyOwnerKey(candidateKey)) {
      const nextCount = failed && failed.resetAt > now ? failed.count + 1 : 1;
      lockVerifyFailedAttempts.set(clientIp, { count: nextCount, resetAt: now + 5 * 60 * 1000 });
      res.status(401).json({ error: 'Sahi Owner Access Key bhi dalein.' });
      return;
    }
  }

  const cleanCode = typeof code === 'string' ? code.replace(/\D/g, '') : '';
  if (!/^\d{6}$/.test(cleanCode)) {
    res.status(400).json({ error: '6-digit numeric verification code dalein.' });
    return;
  }

  if (!activeEmailOtp || activeEmailOtp.expiresAt < now) {
    activeEmailOtp = null;
    res.status(400).json({ error: 'Code expire ho gaya hai ya bheja nahi gaya. Pehle naya code bhejein.' });
    return;
  }

  const candidateHash = crypto.scryptSync(cleanCode, activeEmailOtp.salt, 32);
  const storedHash = Buffer.from(activeEmailOtp.codeHashHex, 'hex');
  const isMatch =
    candidateHash.length === storedHash.length &&
    crypto.timingSafeEqual(candidateHash, storedHash);

  if (!isMatch) {
    activeEmailOtp.attempts += 1;
    const nextCount = failed && failed.resetAt > now ? failed.count + 1 : 1;
    lockVerifyFailedAttempts.set(clientIp, { count: nextCount, resetAt: now + 5 * 60 * 1000 });
    if (activeEmailOtp.attempts >= 5) {
      activeEmailOtp = null;
      res.status(401).json({ error: '5 baar galat code dala gaya. Naya verification code bhejein.' });
      return;
    }
    res.status(401).json({
      error: `Galat code hai. (${5 - activeEmailOtp.attempts} koshish bachi hain)`,
    });
    return;
  }

  activeEmailOtp = null;
  lockVerifyFailedAttempts.delete(clientIp);
  res.json({ unlocked: true, token: issueOwnerToken() });
});

app.post('/api/chat', async (req, res) => {
  const { messages, notes, mode } = req.body as {
    messages?: IncomingMessage[];
    notes?: string[];
    mode?: 'chat' | 'article';
  };

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'Messages array is required.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  // Pre-model content filtering layer on latest user message
  const latestUserMsg = [...messages].reverse().find((m) => m.role === 'user');
  if (latestUserMsg && evaluateContentSafety(String(latestUserMsg.text || '')).blocked) {
    res.write(`data: ${JSON.stringify({ blocked: true, text: BLOCKED_CONTENT_MESSAGE })}\n\n`);
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
    return;
  }

  try {
    usageCounters.aiChatCalls += 1;
    const ai = getAiClient();
    const notesList = Array.isArray(notes) ? notes.filter((n) => typeof n === 'string' && n.trim()) : [];
    const notesBlock = notesList.length
      ? `\n\nUser ne tumhe ye baatein yaad rakhne ko kaha hai:\n${notesList.map((n, i) => `${i + 1}. ${n}`).join('\n')}`
      : '';

    const systemInstruction =
      HASSAAN_BASE_SYSTEM_PROMPT +
      (mode === 'article' ? ARTICLE_EXTRA_PROMPT : '') +
      notesBlock;

    const recentMessages = messages.slice(-16).map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(m.text || '') }],
    }));

    const stream = await ai.models.generateContentStream({
      model: MODEL_NAME,
      contents: recentMessages,
      config: {
        systemInstruction,
        safetySettings: SAFETY_SETTINGS,
        thinkingConfig: {
          thinkingLevel: mode === 'article' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
        },
      },
    });

    let accumulated = '';
    let blockedBySafety = false;

    for await (const chunk of stream) {
      const finishReason = String(chunk.candidates?.[0]?.finishReason || '');
      const promptBlockReason = String(chunk.promptFeedback?.blockReason || '');

      if (
        finishReason === 'SAFETY' ||
        finishReason === 'PROHIBITED_CONTENT' ||
        finishReason === 'SPII' ||
        Boolean(promptBlockReason)
      ) {
        blockedBySafety = true;
        break;
      }

      const text = chunk.text;
      if (text) {
        accumulated += text;
        if (containsBlockedContent(accumulated)) {
          blockedBySafety = true;
          break;
        }
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }

    if (blockedBySafety || !accumulated.trim()) {
      res.write(`data: ${JSON.stringify({ blocked: true, text: BLOCKED_CONTENT_MESSAGE })}\n\n`);
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (/SAFETY|PROHIBITED_CONTENT|BLOCKED/i.test(rawMsg)) {
      res.write(`data: ${JSON.stringify({ blocked: true, text: BLOCKED_CONTENT_MESSAGE })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
      return;
    }
    const formatted = formatApiError(err);
    res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
    res.end();
  }
});

interface PhotoEditStatePayload {
  brightness: number;
  contrast: number;
  saturation: number;
  sepia: number;
  grayscale: number;
  blur: number;
  hueRotate: number;
  warmth: number;
  vignette: number;
  rotate: number;
  flipH: boolean;
  flipV: boolean;
  overlayText: string;
  overlayPosition: 'top' | 'center' | 'bottom';
  overlayColor: string;
}

app.post('/api/photo-edit', async (req, res) => {
  const { instruction, currentState, imageBase64, mimeType } = req.body as {
    instruction?: string;
    currentState?: PhotoEditStatePayload;
    imageBase64?: string;
    mimeType?: string;
  };

  if (!instruction || !currentState) {
    res.status(400).json({ error: 'Instruction and currentState are required.' });
    return;
  }

  if (evaluateContentSafety(instruction).blocked) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }

  try {
    const ai = getAiClient();

    const promptText = `You are Hassaan's Photo Studio Editor engine.
The user wants to edit their photo using natural language (Hindi, Hinglish, or English).
Current canvas edit state:
${JSON.stringify(currentState)}

User instruction: "${instruction}"

Return the updated COMPLETE photo edit state and a warm, concise reply in the same language (Hindi/Hinglish/English) with a friendly emoji explaining what edit you applied.
Parameter ranges & rules:
- brightness: 30 to 200 (default 100)
- contrast: 30 to 200 (default 100)
- saturation: 0 to 220 (default 100)
- sepia: 0 to 100 (default 0)
- grayscale: 0 to 100 (default 0)
- blur: 0 to 12 (default 0, in px)
- hueRotate: -180 to 180 (default 0, in deg)
- warmth: -50 to 50 (default 0; positive = warm golden tint, negative = cool blue tint)
- vignette: 0 to 100 (default 0)
- rotate: multiples of 90 (0, 90, 180, 270). If user says "ghumao" / "rotate right", add 90 modulo 360. If "left rotate", add 270 modulo 360.
- flipH: boolean (mirror horizontal)
- flipV: boolean (flip vertical)
- overlayText: string (text watermark/caption on image; empty string if none or if user says remove text)
- overlayPosition: "top" | "center" | "bottom"
- overlayColor: hex color string (default "#FFFFFF")
- If user says "reset", "original", "pehle jaisa", set all values back to defaults (brightness 100, contrast 100, saturation 100, sepia 0, grayscale 0, blur 0, hueRotate 0, warmth 0, vignette 0, rotate 0, flipH false, flipV false, overlayText "").
- If user asks for "enhance", "sudharo", "saaf", "sundar", "hd look", apply subtle tasteful boosts (e.g. brightness ~108, contrast ~114, saturation ~115, warmth ~6, vignette ~12).
- If user asks for "vintage" or "retro", use sepia ~45, contrast ~108, warmth ~18, vignette ~35, saturation ~85.
- If user asks for "cinematic", use contrast ~120, saturation ~92, warmth ~-8 or +10, vignette ~45.
- Preserve unmodified properties from currentState unless resetting.`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (imageBase64 && mimeType) {
      parts.push({
        inlineData: {
          mimeType,
          data: imageBase64,
        },
      });
    }
    parts.push({ text: promptText });

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: { parts },
      config: {
        safetySettings: SAFETY_SETTINGS,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Warm, concise confirmation in Hindi/Hinglish/English with a friendly emoji.',
            },
            state: {
              type: Type.OBJECT,
              properties: {
                brightness: { type: Type.NUMBER },
                contrast: { type: Type.NUMBER },
                saturation: { type: Type.NUMBER },
                sepia: { type: Type.NUMBER },
                grayscale: { type: Type.NUMBER },
                blur: { type: Type.NUMBER },
                hueRotate: { type: Type.NUMBER },
                warmth: { type: Type.NUMBER },
                vignette: { type: Type.NUMBER },
                rotate: { type: Type.NUMBER },
                flipH: { type: Type.BOOLEAN },
                flipV: { type: Type.BOOLEAN },
                overlayText: { type: Type.STRING },
                overlayPosition: { type: Type.STRING },
                overlayColor: { type: Type.STRING },
              },
              required: [
                'brightness',
                'contrast',
                'saturation',
                'sepia',
                'grayscale',
                'blur',
                'hueRotate',
                'warmth',
                'vignette',
                'rotate',
                'flipH',
                'flipV',
                'overlayText',
                'overlayPosition',
                'overlayColor',
              ],
            },
          },
          required: ['reply', 'state'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

interface ItunesTrack {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  releaseDate?: string;
  primaryGenreName?: string;
}

interface NormalizedSong {
  id: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  previewUrl: string;
  fullAudioUrl?: string;
  videoId?: string;
  durationMs: number;
  durationText?: string;
  releaseYear: string;
  genre: string;
  youtubeUrl: string;
  ytMusicUrl: string;
  spotifyUrl: string;
  jioSaavnUrl: string;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function formatSecondsToDuration(totalSec: number): string {
  if (!totalSec || totalSec <= 0) return '';
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

interface SaavnCandidate {
  id: string;
  title: string;
  artist: string;
  album: string;
  year: string;
  durationSec: number;
  playCount: number;
  artworkUrl: string;
  fullAudioUrl: string;
  jioSaavnUrl: string;
}

async function fetchSaavnFullSongs(term: string, limit = 8): Promise<SaavnCandidate[]> {
  try {
    const url = `https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(term)}&limit=${limit}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!response.ok) return [];
    const json = (await response.json()) as {
      success?: boolean;
      data?: {
        results?: Array<{
          id?: string;
          name?: string;
          duration?: number | string;
          year?: string;
          playCount?: number;
          url?: string;
          album?: { name?: string };
          artists?: { primary?: Array<{ name?: string }> };
          image?: Array<{ quality?: string; url?: string }>;
          downloadUrl?: Array<{ quality?: string; url?: string }>;
        }>;
      };
    };
    const results = json?.data?.results;
    if (!Array.isArray(results)) return [];

    const out: SaavnCandidate[] = [];
    for (const item of results) {
      const title = decodeHtmlEntities((item.name || '').trim());
      const durationSec = Number(item.duration || 0);
      const artists = (item.artists?.primary || [])
        .map((a) => decodeHtmlEntities((a.name || '').trim()))
        .filter(Boolean)
        .join(', ');
      if (!title || durationSec < 60) continue;
      if (containsBlockedContent(`${title} ${artists}`)) continue;

      const downloads = Array.isArray(item.downloadUrl) ? item.downloadUrl : [];
      const bestAudio =
        downloads.find((d) => d.quality === '320kbps')?.url ||
        downloads.find((d) => d.quality === '160kbps')?.url ||
        downloads[downloads.length - 1]?.url ||
        '';
      if (!bestAudio) continue;

      const imgs = Array.isArray(item.image) ? item.image : [];
      const bestImg =
        imgs.find((im) => im.quality === '500x500')?.url || imgs[imgs.length - 1]?.url || '';

      out.push({
        id: String(item.id || `${title}-${durationSec}`),
        title,
        artist: artists || 'Music',
        album: decodeHtmlEntities((item.album?.name || '').trim()),
        year: String(item.year || ''),
        durationSec,
        playCount: Number(item.playCount || 0),
        artworkUrl: bestImg,
        fullAudioUrl: bestAudio,
        jioSaavnUrl: item.url || `https://www.jiosaavn.com/search/song/${encodeURIComponent(title)}`,
      });
    }
    return out;
  } catch {
    return [];
  }
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

function findMatchingSaavnAudio(
  saavnPool: SaavnCandidate[],
  songTitle: string,
  songArtist: string,
  durationSec: number
): SaavnCandidate | null {
  const titleWords = normalizeWords(songTitle);
  const artistWords = new Set(normalizeWords(songArtist));

  let bestMatch: SaavnCandidate | null = null;
  let bestScore = 0;

  for (const cand of saavnPool) {
    const candTitleLower = cand.title.toLowerCase();
    const candWords = normalizeWords(cand.title);
    const titleOverlap = candWords.filter((w) => titleWords.includes(w)).length;
    if (titleOverlap === 0 && !songTitle.toLowerCase().includes(candTitleLower)) continue;

    const candArtistWords = normalizeWords(cand.artist);
    const artistMatch =
      candArtistWords.some((w) => artistWords.has(w) || titleWords.includes(w));
    const durationDiff = durationSec > 0 ? Math.abs(cand.durationSec - durationSec) : 999;

    // Require either matching artist token or very close duration + popular official track
    if (!artistMatch && !(durationDiff <= 15 && cand.playCount >= 50000)) continue;

    const score =
      titleOverlap * 3 +
      (artistMatch ? 4 : 0) +
      (durationDiff <= 10 ? 3 : durationDiff <= 20 ? 1 : 0) +
      (cand.playCount >= 500000 ? 2 : 0);

    if (score > bestScore) {
      bestScore = score;
      bestMatch = cand;
    }
  }

  return bestMatch;
}

function parseDurationTextToSec(text: string): number {
  const parts = text
    .trim()
    .split(':')
    .map((p) => Number(p.replace(/[^0-9]/g, '')));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

interface YoutubeCandidate {
  videoId: string;
  title: string;
  channel: string;
  durationText: string;
  durationSec: number;
  thumbnailUrl: string;
}

function extractBalancedJson(source: string, startIndex: number): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = startIndex; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return source.slice(startIndex, i + 1);
      }
    }
  }
  return null;
}

function collectVideoRenderers(node: unknown, out: Record<string, unknown>[], limit = 30) {
  if (!node || typeof node !== 'object' || out.length >= limit) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectVideoRenderers(item, out, limit);
      if (out.length >= limit) break;
    }
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
    out.push(obj.videoRenderer as Record<string, unknown>);
  }
  for (const val of Object.values(obj)) {
    if (val && typeof val === 'object') {
      collectVideoRenderers(val, out, limit);
      if (out.length >= limit) break;
    }
  }
}

async function isYoutubeEmbeddable(videoId: string): Promise<boolean> {
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
      { signal: AbortSignal.timeout(3500) }
    );
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchYoutubeFullSongs(term: string, rawUserQuery: string, limit = 10): Promise<YoutubeCandidate[]> {
  try {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(term)}`;
    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
      },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) return [];
    const html = await response.text();
    const marker = 'var ytInitialData = ';
    const idx = html.indexOf(marker);
    if (idx === -1) return [];
    const jsonStart = html.indexOf('{', idx + marker.length);
    if (jsonStart === -1) return [];
    const jsonText = extractBalancedJson(html, jsonStart);
    if (!jsonText) return [];

    const data = JSON.parse(jsonText) as unknown;
    const renderers: Record<string, unknown>[] = [];
    collectVideoRenderers(data, renderers, 35);

    const wantsLongMix = /\b(jukebox|mashup|mix|playlist|nonstop|non stop|lofi|1 hour|one hour|album|full album)\b/i.test(
      rawUserQuery
    );

    const candidates: YoutubeCandidate[] = [];
    const seenIds = new Set<string>();

    for (const vr of renderers) {
      const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
      if (!videoId || seenIds.has(videoId)) continue;

      const titleObj = vr.title as { runs?: { text?: string }[]; simpleText?: string } | undefined;
      const title =
        titleObj?.runs?.map((r) => r.text || '').join('').trim() || titleObj?.simpleText?.trim() || '';
      if (!title) continue;
      if (containsBlockedContent(title)) continue;

      const lengthObj = vr.lengthText as { simpleText?: string } | undefined;
      const durationText = lengthObj?.simpleText?.trim() || '';
      if (!durationText) continue; // skip live streams
      const durationSec = parseDurationTextToSec(durationText);

      // Skip YouTube Shorts / tiny clips (< 60s) so user always gets full songs
      if (durationSec < 60) continue;
      // Deprioritize / skip ultra-long jukeboxes unless requested
      if (!wantsLongMix && durationSec > 1200) continue;

      const ownerObj = (vr.ownerText || vr.longBylineText) as { runs?: { text?: string }[] } | undefined;
      const channel = ownerObj?.runs?.[0]?.text?.trim() || 'Music';

      const thumbObj = vr.thumbnail as { thumbnails?: { url?: string }[] } | undefined;
      const thumbs = thumbObj?.thumbnails || [];
      const rawThumb = thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      const thumbnailUrl = rawThumb.startsWith('//') ? `https:${rawThumb}` : rawThumb;

      seenIds.add(videoId);
      candidates.push({
        videoId,
        title,
        channel,
        durationText,
        durationSec,
        thumbnailUrl,
      });

      if (candidates.length >= limit + 4) break;
    }

    // Verify embeddability for top candidates in parallel
    const checked = await Promise.all(
      candidates.map(async (c) => ({
        candidate: c,
        embeddable: await isYoutubeEmbeddable(c.videoId),
      }))
    );

    const embeddableOnly = checked.filter((item) => item.embeddable).map((item) => item.candidate);
    const pool = embeddableOnly.length > 0 ? embeddableOnly : candidates;
    return pool.slice(0, limit);
  } catch {
    return [];
  }
}

function mapYoutubeCandidateToSong(c: YoutubeCandidate): NormalizedSong {
  const cleanSearch = `${c.title} ${c.channel}`.slice(0, 120);
  return {
    id: `yt-${c.videoId}`,
    title: c.title,
    artist: c.channel,
    album: 'Full Song',
    artworkUrl: c.thumbnailUrl,
    previewUrl: '',
    videoId: c.videoId,
    durationMs: c.durationSec * 1000,
    durationText: c.durationText,
    releaseYear: '',
    genre: 'Full Audio / Video',
    youtubeUrl: `https://www.youtube.com/watch?v=${c.videoId}`,
    ytMusicUrl: `https://music.youtube.com/watch?v=${c.videoId}`,
    spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(cleanSearch)}`,
    jioSaavnUrl: `https://www.jiosaavn.com/search/song/${encodeURIComponent(cleanSearch)}`,
  };
}

async function fetchItunesTracks(term: string, country: 'IN' | 'US', limit = 10): Promise<ItunesTrack[]> {
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&country=${country}&limit=${limit}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) return [];
    const data = (await response.json()) as { results?: ItunesTrack[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}

function mapTrackToSong(track: ItunesTrack): NormalizedSong | null {
  if (!track.trackId || !track.trackName) return null;
  const title = track.trackName;
  const artist = track.artistName || 'Unknown Artist';
  if (containsBlockedContent(`${title} ${artist}`)) return null;
  const searchLabel = `${title} ${artist}`;
  return {
    id: String(track.trackId),
    title,
    artist,
    album: track.collectionName || '',
    artworkUrl: (track.artworkUrl100 || '').replace('100x100bb', '300x300bb'),
    previewUrl: track.previewUrl || '',
    durationMs: Number(track.trackTimeMillis || 0),
    releaseYear: track.releaseDate ? track.releaseDate.slice(0, 4) : '',
    genre: track.primaryGenreName || '',
    youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(searchLabel)}`,
    ytMusicUrl: `https://music.youtube.com/search?q=${encodeURIComponent(searchLabel)}`,
    spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(searchLabel)}`,
    jioSaavnUrl: `https://www.jiosaavn.com/search/song/${encodeURIComponent(searchLabel)}`,
  };
}

async function resolveFuzzySongQueries(rawQuery: string): Promise<string[]> {
  try {
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `User searched for a song using casual typing, typos, Hinglish, Urdu, Hindi, or partial lyrics: "${rawQuery}".
Return 1 to 3 clean, accurate music search queries (exact song title + artist name) to find this song in a global music catalog (like Bollywood, Punjabi, Urdu, Pakistani, English, Arabic, K-pop, classics, etc.).`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            queries: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['queries'],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? '{}').trim()) as { queries?: string[] };
    return Array.isArray(parsed.queries) ? parsed.queries.filter((q) => typeof q === 'string' && q.trim()).slice(0, 3) : [];
  } catch {
    return [];
  }
}

app.post('/api/songs/search', async (req, res) => {
  const { query } = req.body as { query?: string };
  const rawQuery = (query || '').trim();
  if (!rawQuery) {
    res.status(400).json({ error: 'Song query is required.' });
    return;
  }

  if (evaluateContentSafety(rawQuery).blocked) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }

  try {
    usageCounters.songSearches += 1;
    const hasSongWord = /\b(song|songs|gaana|gana|music|audio|video|lyrics)\b/i.test(rawQuery);
    const ytSearchTerm = hasSongWord ? rawQuery : `${rawQuery} full song`;
    const saavnQuery =
      rawQuery
        .replace(/\b(full|song|songs|gaana|gana|music|audio|video|lyrics|bajao|sunao|play|karo)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim() || rawQuery;

    const [ytResults, saavnResults, inTracks] = await Promise.all([
      fetchYoutubeFullSongs(ytSearchTerm, rawQuery, 12),
      fetchSaavnFullSongs(saavnQuery, 8),
      fetchItunesTracks(saavnQuery, 'IN', 8),
    ]);

    const seen = new Map<string, NormalizedSong>();
    const addYoutube = (items: YoutubeCandidate[], audioPool: SaavnCandidate[]) => {
      for (const c of items) {
        const song = mapYoutubeCandidateToSong(c);
        const matchedAudio = findMatchingSaavnAudio(audioPool, c.title, c.channel, c.durationSec);
        if (matchedAudio) {
          song.fullAudioUrl = matchedAudio.fullAudioUrl;
          song.jioSaavnUrl = matchedAudio.jioSaavnUrl;
          if (!song.releaseYear && matchedAudio.year) {
            song.releaseYear = matchedAudio.year;
          }
          if (matchedAudio.album) {
            song.album = matchedAudio.album;
          }
        }
        if (!seen.has(song.id)) {
          seen.set(song.id, song);
        }
      }
    };

    addYoutube(ytResults, saavnResults);

    let resolvedQuery = rawQuery;
    const looksDescriptive =
      seen.size < 3 ||
      /\b(wala|wali|movie|film|lyrics|sad|romantic|trending|famous|purana|naya|old|new|ka|ki|ke)\b/i.test(rawQuery);

    if (looksDescriptive && seen.size < 6) {
      const smartQueries = await resolveFuzzySongQueries(rawQuery);
      if (smartQueries.length > 0) {
        if (seen.size === 0) {
          resolvedQuery = smartQueries[0];
        }
        const [smartYtBatches, smartSaavnBatches] = await Promise.all([
          Promise.all(
            smartQueries.slice(0, 2).map((sq) => fetchYoutubeFullSongs(`${sq} full song`, rawQuery, 5))
          ),
          Promise.all(smartQueries.slice(0, 2).map((sq) => fetchSaavnFullSongs(sq, 4))),
        ]);
        const mergedSaavn = [...saavnResults, ...smartSaavnBatches.flat()];
        for (const batch of smartYtBatches) {
          addYoutube(batch, mergedSaavn);
        }
      }
    }

    // If Saavn returned popular official tracks that don't yet have fullAudioUrl in YouTube results, add them too
    const queryWords = normalizeWords(saavnQuery);
    const officialSaavn = saavnResults.filter(
      (s) =>
        s.playCount >= 100000 ||
        normalizeWords(`${s.title} ${s.artist}`).some((w) => queryWords.includes(w))
    );
    const hasBoostableAlready = Array.from(seen.values()).some((s) => Boolean(s.fullAudioUrl));
    if (!hasBoostableAlready && officialSaavn.length > 0) {
      const topOfficial = officialSaavn.slice(0, 3).map((s): NormalizedSong => {
        const cleanSearch = `${s.title} ${s.artist}`.slice(0, 120);
        const sWords = normalizeWords(s.title);
        const matchedYt = ytResults.find((yt) => {
          const ytTitleLower = yt.title.toLowerCase();
          return (
            sWords.some((w) => ytTitleLower.includes(w)) &&
            Math.abs(yt.durationSec - s.durationSec) <= 20
          );
        });
        return {
          id: `saavn-${s.id}`,
          title: s.title,
          artist: s.artist,
          album: s.album || 'Full Song',
          artworkUrl: s.artworkUrl,
          previewUrl: '',
          fullAudioUrl: s.fullAudioUrl,
          videoId: matchedYt?.videoId,
          durationMs: s.durationSec * 1000,
          durationText: formatSecondsToDuration(s.durationSec),
          releaseYear: s.year,
          genre: '320kbps Full Audio',
          youtubeUrl: matchedYt
            ? `https://www.youtube.com/watch?v=${matchedYt.videoId}`
            : `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanSearch)}`,
          ytMusicUrl: matchedYt
            ? `https://music.youtube.com/watch?v=${matchedYt.videoId}`
            : `https://music.youtube.com/search?q=${encodeURIComponent(cleanSearch)}`,
          spotifyUrl: `https://open.spotify.com/search/${encodeURIComponent(cleanSearch)}`,
          jioSaavnUrl: s.jioSaavnUrl,
        };
      });
      // Prepend top boostable official tracks ahead of unboosted results
      const reordered = new Map<string, NormalizedSong>();
      for (const s of topOfficial) {
        reordered.set(s.id, s);
      }
      for (const [k, v] of seen.entries()) {
        if (!reordered.has(k)) {
          reordered.set(k, v);
        }
      }
      seen.clear();
      for (const [k, v] of reordered.entries()) {
        seen.set(k, v);
      }
    }

    // If both YouTube & Saavn returned nothing, pair iTunes results with on-demand YouTube resolution
    if (seen.size === 0 && inTracks.length > 0) {
      const fallbackItunes = inTracks
        .map(mapTrackToSong)
        .filter((s): s is NormalizedSong => s !== null)
        .slice(0, 6);

      const resolvedFallback = await Promise.all(
        fallbackItunes.map(async (song) => {
          const ytMatch = await fetchYoutubeFullSongs(`${song.title} ${song.artist} full song`, rawQuery, 1);
          if (ytMatch[0]) {
            return {
              ...song,
              videoId: ytMatch[0].videoId,
              durationText: ytMatch[0].durationText,
              durationMs: ytMatch[0].durationSec * 1000,
              youtubeUrl: `https://www.youtube.com/watch?v=${ytMatch[0].videoId}`,
              ytMusicUrl: `https://music.youtube.com/watch?v=${ytMatch[0].videoId}`,
            };
          }
          return song;
        })
      );
      for (const s of resolvedFallback) {
        seen.set(s.id, s);
      }
    } else if (seen.size > 0 && inTracks.length > 0) {
      // Enrich first few full-song results with releaseYear/artwork metadata if title matches
      const firstItunes = inTracks[0];
      const firstYear = firstItunes?.releaseDate ? firstItunes.releaseDate.slice(0, 4) : '';
      if (firstYear) {
        for (const [key, song] of seen.entries()) {
          if (
            firstItunes.trackName &&
            song.title.toLowerCase().includes(firstItunes.trackName.toLowerCase().slice(0, 8)) &&
            !song.releaseYear
          ) {
            seen.set(key, { ...song, releaseYear: firstYear });
          }
        }
      }
    }

    const songs = Array.from(seen.values()).slice(0, 12);
    res.json({
      query: resolvedQuery,
      songs,
      youtubeSearchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(resolvedQuery + ' full song')}`,
      ytMusicSearchUrl: `https://music.youtube.com/search?q=${encodeURIComponent(resolvedQuery)}`,
      spotifySearchUrl: `https://open.spotify.com/search/${encodeURIComponent(resolvedQuery)}`,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/songs/resolve-full', async (req, res) => {
  const { title, artist } = req.body as { title?: string; artist?: string };
  const query = `${title || ''} ${artist || ''}`.trim();
  if (!query) {
    res.status(400).json({ error: 'Song title is required.' });
    return;
  }
  if (evaluateContentSafety(query).blocked) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }
  try {
    const [matches, saavnPool] = await Promise.all([
      fetchYoutubeFullSongs(`${query} full song`, query, 3),
      fetchSaavnFullSongs(query, 4),
    ]);
    const best = matches[0];
    const matchedSaavn = best
      ? findMatchingSaavnAudio(saavnPool, best.title, best.channel, best.durationSec)
      : saavnPool[0] || null;

    if (!best && !matchedSaavn) {
      res.status(404).json({ error: 'Full song stream nahi mil paya.' });
      return;
    }
    res.json({
      videoId: best?.videoId,
      fullAudioUrl: matchedSaavn?.fullAudioUrl,
      durationText: best?.durationText || (matchedSaavn ? formatSecondsToDuration(matchedSaavn.durationSec) : undefined),
      durationMs: best ? best.durationSec * 1000 : matchedSaavn ? matchedSaavn.durationSec * 1000 : undefined,
      youtubeUrl: best ? `https://www.youtube.com/watch?v=${best.videoId}` : undefined,
      ytMusicUrl: best ? `https://music.youtube.com/watch?v=${best.videoId}` : undefined,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ml/vision-analyze', async (req, res) => {
  const { imageBase64, mimeType, question } = req.body as {
    imageBase64?: string;
    mimeType?: string;
    question?: string;
  };

  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ error: 'Image data zaroori hai.' });
    return;
  }

  if (question && evaluateContentSafety(question).blocked) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }

  try {
    usageCounters.visionAnalyses += 1;
    const ai = getAiClient();
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    const promptText = question?.trim()
      ? `Analyze this image thoroughly for Computer Vision ML inspection and also answer the user's question: "${question.trim()}". Provide Hinglish/English friendly summary.`
      : 'Analyze this image thoroughly for Computer Vision ML inspection: classify the main scene, detect all visible objects with confidence percentage (0-100), extract any readable OCR text, identify dominant colors, and suggest classification tags.';

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [
        {
          role: 'user',
          parts: [
            { text: promptText },
            {
              inlineData: {
                mimeType: mimeType || 'image/jpeg',
                data: cleanBase64,
              },
            },
          ],
        },
      ],
      config: {
        safetySettings: SAFETY_SETTINGS,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            scene: { type: Type.STRING },
            summary: { type: Type.STRING },
            objects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  confidence: { type: Type.NUMBER },
                  details: { type: Type.STRING },
                },
                required: ['name', 'confidence', 'details'],
              },
            },
            dominantColors: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            ocrText: { type: Type.STRING },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['scene', 'summary', 'objects', 'dominantColors', 'ocrText', 'tags'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as {
      scene?: string;
      summary?: string;
      objects?: { name: string; confidence: number; details: string }[];
      dominantColors?: string[];
      ocrText?: string;
      tags?: string[];
    };

    const fullTextToCheck = `${parsed.scene || ''} ${parsed.summary || ''} ${parsed.ocrText || ''}`;
    if (containsBlockedContent(fullTextToCheck)) {
      res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
      return;
    }

    res.json({
      scene: parsed.scene || 'General Scene',
      summary: parsed.summary || 'Image analyzed.',
      objects: Array.isArray(parsed.objects) ? parsed.objects : [],
      dominantColors: Array.isArray(parsed.dominantColors) ? parsed.dominantColors : [],
      ocrText: parsed.ocrText || '',
      tags: Array.isArray(parsed.tags) ? parsed.tags : [],
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ml/nlp-analyze', async (req, res) => {
  const { text } = req.body as { text?: string };
  if (!text || typeof text !== 'string' || !text.trim()) {
    res.status(400).json({ error: 'Analyze karne ke liye text likhein.' });
    return;
  }

  if (evaluateContentSafety(text).blocked) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }

  try {
    usageCounters.nlpAnalyses += 1;
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Perform complete NLP analysis on the following text (it may be English, Hindi, Hinglish, or Urdu-mixed).
Extract language, sentiment (Positive / Negative / Neutral / Mixed), sentimentScore (-1.0 to 1.0), user intent, keywords, named entities (Person, Org, Location, Date, Concept, Product), concise summary, and a friendly Hinglish explanation.

Text:
"""
${text.trim()}
"""`,
            },
          ],
        },
      ],
      config: {
        safetySettings: SAFETY_SETTINGS,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            language: { type: Type.STRING },
            sentiment: { type: Type.STRING },
            sentimentScore: { type: Type.NUMBER },
            intent: { type: Type.STRING },
            keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            entities: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING },
                  type: { type: Type.STRING },
                },
                required: ['text', 'type'],
              },
            },
            summary: { type: Type.STRING },
            hinglishExplanation: { type: Type.STRING },
          },
          required: [
            'language',
            'sentiment',
            'sentimentScore',
            'intent',
            'keywords',
            'entities',
            'summary',
            'hinglishExplanation',
          ],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as {
      language?: string;
      sentiment?: string;
      sentimentScore?: number;
      intent?: string;
      keywords?: string[];
      entities?: { text: string; type: string }[];
      summary?: string;
      hinglishExplanation?: string;
    };

    if (containsBlockedContent(`${parsed.summary || ''} ${parsed.hinglishExplanation || ''}`)) {
      res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
      return;
    }

    res.json({
      language: parsed.language || 'Unknown',
      sentiment: parsed.sentiment || 'Neutral',
      sentimentScore: typeof parsed.sentimentScore === 'number' ? parsed.sentimentScore : 0,
      intent: parsed.intent || 'Informational',
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      entities: Array.isArray(parsed.entities) ? parsed.entities : [],
      summary: parsed.summary || '',
      hinglishExplanation: parsed.hinglishExplanation || '',
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ml/assistant', async (req, res) => {
  const { topic, taskType } = req.body as {
    topic?: string;
    taskType?: 'python_sklearn' | 'pytorch' | 'explain' | 'recommend';
  };

  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    res.status(400).json({ error: 'ML topic ya problem likhein.' });
    return;
  }

  if (evaluateContentSafety(topic).blocked) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }

  const modeLabel =
    taskType === 'pytorch'
      ? 'PyTorch Deep Learning code & architecture'
      : taskType === 'explain'
      ? 'Clear Hinglish concept explanation + Python example'
      : taskType === 'recommend'
      ? 'Best ML algorithm recommendation, feature engineering & code'
      : 'Production scikit-learn Python pipeline';

  try {
    usageCounters.mlRuns += 1;
    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `You are a senior Machine Learning engineer helping a user inside Hassaan ML Lab.
Mode: ${modeLabel}
User Problem/Topic: "${topic.trim()}"

Return:
1. Short clear title
2. Friendly Hinglish + English explanation (clear, accurate, practical; never say "Namaste", use "Hello" if greeting)
3. List of 2-4 recommended ML algorithms/models
4. Clean, complete runnable Python code snippet (no markdown backticks inside JSON string, pure code)
5. 3 practical training/tuning tips`,
            },
          ],
        },
      ],
      config: {
        safetySettings: SAFETY_SETTINGS,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            explanation: { type: Type.STRING },
            recommendedModels: { type: Type.ARRAY, items: { type: Type.STRING } },
            codeSnippet: { type: Type.STRING },
            tips: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: ['title', 'explanation', 'recommendedModels', 'codeSnippet', 'tips'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as {
      title?: string;
      explanation?: string;
      recommendedModels?: string[];
      codeSnippet?: string;
      tips?: string[];
    };

    if (containsBlockedContent(`${parsed.explanation || ''} ${parsed.codeSnippet || ''}`)) {
      res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
      return;
    }

    res.json({
      title: parsed.title || 'ML Pipeline',
      explanation: (parsed.explanation || '').replace(/\bnamaste\b/gi, 'Hello'),
      recommendedModels: Array.isArray(parsed.recommendedModels) ? parsed.recommendedModels : [],
      codeSnippet: parsed.codeSnippet || '',
      tips: Array.isArray(parsed.tips) ? parsed.tips : [],
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Track client-side ML runs, song plays, and photo studio edits for usage metering
app.post('/api/usage/event', (req, res) => {
  const { category } = req.body as { category?: string };
  if (category === 'ml_local') usageCounters.mlRuns += 1;
  else if (category === 'song_play') usageCounters.songPlays += 1;
  else if (category === 'photo_edit') usageCounters.photoEdits += 1;
  else {
    res.status(400).json({ error: 'Invalid usage category.' });
    return;
  }
  res.json({ ok: true });
});


app.get('/api/owner/dashboard', requireOwnerAuth, (_req, res) => {
  res.json(getDashboardPayload());
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
          if (filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hassaan server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
