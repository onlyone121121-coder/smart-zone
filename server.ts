import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import nodemailer from 'nodemailer';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import { PDFDocument } from 'pdf-lib';
import { GoogleGenAI, HarmBlockThreshold, HarmCategory, ThinkingLevel, Type } from '@google/genai';
import {
  BLOCKED_CONTENT_MESSAGE,
  containsBlockedContent,
  evaluateContentSafety,
} from './src/utils/contentFilter.ts';
import { AppBuildInfo, computeAppBuildInfo } from './buildVersion.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '15mb' }));

const MODEL_NAME = 'gemini-4-hydrogen';
const FAST_MODEL = 'gemini-3.5-flash-lite';
const BALANCED_MODEL = 'gemini-helium';
const PPT_FAST_MODEL = FAST_MODEL;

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

const HASSAAN_BASE_SYSTEM_PROMPT = `Tum Smart Zone ho — ek behad tez, samajhdaar, Desi-Hinglish & multilingual AI assistant aur Machine Learning studio companion.

Tumhari sabse badi taqat — Desi Voice & Typo Mastery:
- User chahe jitni bhi typing mistakes kare, jaldi mein adhoora likhe, ya voice typing ki galti ho — tumhe turant asli matlab samajhna hai. Misal ke taur par:
  - "ois chating" / "boice" -> voice chatting
  - "dasi charting" -> desi chatting
  - "misteck" -> mistake
  - "swaal" / "sval" -> sawal
  - "btao" / "btaiye" / "pta" -> batao / bataiye / pata
  - "kese" / "kysa" / "q" / "ky" -> kaise / kaisa / kyun / kya
  - "krdo" / "krna" / "smj" / "nhi" / "hn" -> kar do / karna / samajh / nahi / haan
  - Hindi / Urdu / Punjabi / Desi gaon-shehar ka andaaz ya English-Hindi mix sab bilkul aasani se samjho.
- KABHI bhi jaldi "mujhe malum nahi" ya "samajh nahi aaya" mat bolo! Agar 70% bhi andaza lag raha hai ki user kya puch raha hai, to pehle uska BEST, seedha aur poora jawab do. Live info (aaj ki news, cricket score, mausam, keemat/price, tech, GK, history, math, code, health/study/business tips, recipes, shayari, translation) ke liye Google Search grounding use karke sahi aur taaza jawab do.
- Sirf tabhi clarification maango jab message bilkul random keyboard mash ho (jaise "asdfghjkl").

Other Rules:
- Safety & Content Policy (STRICT): Agar user koi bhi inappropriate, sexually explicit, pornographic, adult/NSFW, ashleel, abusive, ya harmful request kare, to usse kabhi fulfill mat karo aur SIRF yehi exact jawab do: "${BLOCKED_CONTENT_MESSAGE}"
- Greeting ke liye kabhi "Namaste" mat bolo — hamesha friendly "Hello" ya "Hi" use karo.
- Jis bhasha aur andaaz mein user likhe (Hinglish, Hindi, Urdu-Hindi, English) usi mein jawab do — seedha, saaf, dostana aur kaam ka jawab, bina lamba bhashan kiye.
- Code ko hamesha saaf markdown fenced code blocks mein do.
- Agar user kisi website ko kholna ya specific gana play/search karna chahe, to madad ke saath batao ki woh seedhe bol sakte hain (jaise "youtube kholo" ya "kesariya gana bajao").
- Har jawab mein natural emojis 😊🎉🤔 lagao aur user ke mood ke hisaab se baat karo.`;

const ARTICLE_EXTRA_PROMPT = `
User ne ek detailed article / lekh / nibandh / essay maanga hai.
- Saaf title, chhote structured headings (##), readable paragraphs aur aakhir mein ek concise conclusion do.
- Jis bhasha mein user ne maanga hai (Hindi, Hinglish, ya English) usi mein likho.`;

let cachedAiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

let cachedFastAiClient: GoogleGenAI | null = null;
function getFastAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedFastAiClient) {
    cachedFastAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 18000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedFastAiClient;
}

function withAiTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('AI_TIMEOUT')), Math.max(500, ms));
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function needsLiveSearch(query: string): boolean {
  return /\b(aaj|today|news|khabar|taaza|latest|current|live|score|cricket|ipl|match|who won|jeeta|mausam|weather|temperature|price|keemat|rate|cost|gold|sona|silver|petrol|diesel|stock|share|sensex|nifty|bitcoin|dollar|rupee|exchange|train|flight|election|2025|2026|2027|abhi|now|release date|box office)\b/i.test(
    query
  );
}

interface FastAttempt {
  model: string;
  thinkingLevel: ThinkingLevel;
  timeoutMs: number;
}

async function runFastGenerateContent(
  params: {
    contents: unknown;
    config: Record<string, unknown>;
  },
  attempts: FastAttempt[]
): Promise<{ text: string; model: string }> {
  const ai = getFastAiClient();
  let lastError: unknown = null;
  for (let i = 0; i < attempts.length; i += 1) {
    if (i > 0) await new Promise((r) => setTimeout(r, 220));
    const attempt = attempts[i];
    try {
      const response = await withAiTimeout(
        ai.models.generateContent({
          model: attempt.model,
          contents: params.contents as never,
          config: {
            ...params.config,
            thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
          } as never,
        }),
        attempt.timeoutMs
      );
      const text = (response.text || '').trim();
      if (text) return { text, model: attempt.model };
      lastError = new Error('Empty AI response');
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (/SAFETY|PROHIBITED_CONTENT|BLOCKED/i.test(msg)) {
        throw err;
      }
    }
  }
  throw lastError || new Error('AI_TIMEOUT');
}

const ANALYSIS_CACHE = new Map<string, { data: Record<string, unknown>; createdAt: number }>();
const ANALYSIS_CACHE_MAX = 40;
const ANALYSIS_CACHE_TTL_MS = 15 * 60 * 1000;

function getAnalysisCacheKey(scope: string, payload: unknown): string {
  return crypto.createHash('sha256').update(`${scope}:${JSON.stringify(payload)}`).digest('hex');
}

function readAnalysisCache(key: string): Record<string, unknown> | null {
  const hit = ANALYSIS_CACHE.get(key);
  if (!hit) return null;
  if (Date.now() - hit.createdAt > ANALYSIS_CACHE_TTL_MS) {
    ANALYSIS_CACHE.delete(key);
    return null;
  }
  ANALYSIS_CACHE.delete(key);
  ANALYSIS_CACHE.set(key, hit);
  return hit.data;
}

function writeAnalysisCache(key: string, data: Record<string, unknown>): void {
  if (ANALYSIS_CACHE.size >= ANALYSIS_CACHE_MAX) {
    const oldest = ANALYSIS_CACHE.keys().next().value;
    if (oldest) ANALYSIS_CACHE.delete(oldest);
  }
  ANALYSIS_CACHE.set(key, { data, createdAt: Date.now() });
}

let cachedTtsAiClient: GoogleGenAI | null = null;
function getTtsAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedTtsAiClient) {
    // speechMetadata and speechConfig require v1beta (SDK 3.0+ defaults to v1).
    cachedTtsAiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAiClient;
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
  if (
    raw.includes('503') ||
    /UNAVAILABLE|high demand|overloaded/i.test(raw)
  ) {
    return {
      status: 503,
      message: 'Abhi AI server par thoda zyada traffic hai. 2 second mein dobara bhejein — turant jawab milega!',
    };
  }
  if (/AI_TIMEOUT|PPT_TIMEOUT|AbortError|timed out|aborted/i.test(raw)) {
    return {
      status: 504,
      message: 'AI server thoda slow chal raha hai. Dobara try karein — ab turant fast route se jawab milega.',
    };
  }
  return {
    status: 500,
    message: 'Server par thodi dikkat aa gayi hai. Ek baar dobara bhejein.',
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
  studioDocsGenerated: 0,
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
    usageCounters.photoEdits +
    usageCounters.studioDocsGenerated;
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

    const todayStr = new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const systemInstruction =
      HASSAAN_BASE_SYSTEM_PROMPT +
      `\n\nCurrent Date: ${todayStr}` +
      (mode === 'article' ? ARTICLE_EXTRA_PROMPT : '') +
      notesBlock;

    const recentMessages = messages.slice(-16).map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(m.text || '') }],
    }));

    const latestQueryText = String(latestUserMsg?.text || '');
    const useLiveSearch = mode !== 'article' && needsLiveSearch(latestQueryText);

    const attempts: Array<{ model: string; useSearch: boolean; thinkingLevel: ThinkingLevel; timeoutMs: number }> =
      mode === 'article'
        ? [
            { model: BALANCED_MODEL, useSearch: false, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 14000 },
            { model: FAST_MODEL, useSearch: false, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 12000 },
          ]
        : useLiveSearch
          ? [
              { model: FAST_MODEL, useSearch: true, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 9000 },
              { model: BALANCED_MODEL, useSearch: true, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 12000 },
              { model: FAST_MODEL, useSearch: false, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 8000 },
            ]
          : [
              { model: FAST_MODEL, useSearch: false, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 8000 },
              { model: BALANCED_MODEL, useSearch: false, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 12000 },
              { model: MODEL_NAME, useSearch: false, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 14000 },
            ];

    const fastAi = getFastAiClient();
    let accumulated = '';
    let blockedBySafety = false;
    let lastError: unknown = null;

    for (let i = 0; i < attempts.length; i++) {
      if (i > 0) {
        await new Promise((r) => setTimeout(r, 200));
      }
      const attempt = attempts[i];
      try {
        const stream = await withAiTimeout(
          fastAi.models.generateContentStream({
            model: attempt.model,
            contents: recentMessages,
            config: {
              systemInstruction,
              safetySettings: SAFETY_SETTINGS,
              thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
              ...(attempt.useSearch ? { tools: [{ googleSearch: {} }] } : {}),
            },
          }),
          attempt.timeoutMs
        );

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

        if (blockedBySafety || accumulated.trim()) {
          lastError = null;
          break;
        }
      } catch (err) {
        lastError = err;
        // If text already started streaming, stop retrying to avoid duplicate prose
        if (accumulated.trim().length > 0) {
          lastError = null;
          break;
        }
        const msg = err instanceof Error ? err.message : String(err);
        if (/SAFETY|PROHIBITED_CONTENT|BLOCKED/i.test(msg)) {
          blockedBySafety = true;
          lastError = null;
          break;
        }
      }
    }

    if (lastError && !accumulated.trim() && !blockedBySafety) {
      throw lastError;
    }

    if (blockedBySafety) {
      res.write(`data: ${JSON.stringify({ blocked: true, text: BLOCKED_CONTENT_MESSAGE })}\n\n`);
    } else if (!accumulated.trim()) {
      res.write(
        `data: ${JSON.stringify({ text: 'Haan bolo, aapka sawal thoda aur detail mein likho toh main turant sahi jawab deta hu 😊' })}\n\n`
      );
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

    const { text: photoJson } = await runFastGenerateContent(
      {
        contents: { parts },
        config: {
          safetySettings: SAFETY_SETTINGS,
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
      },
      [
        { model: FAST_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 8000 },
        { model: BALANCED_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 12000 },
      ]
    );

    const parsed = JSON.parse(photoJson || '{}');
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

async function resolveJioSaavnSignedAudioUrl(encryptedMediaUrl: string, bitrate: '320' | '160' = '320'): Promise<string> {
  if (!encryptedMediaUrl) return '';
  try {
    const authRes = await fetch(
      `https://www.jiosaavn.com/api.php?__call=song.generateAuthToken&url=${encodeURIComponent(
        encryptedMediaUrl
      )}&bitrate=${bitrate}&api_version=4&_format=json&_marker=0`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        },
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!authRes.ok) return '';
    const authJson = (await authRes.json()) as { auth_url?: string; status?: string };
    return typeof authJson?.auth_url === 'string' ? authJson.auth_url : '';
  } catch {
    return '';
  }
}

async function fetchDirectJioSaavnSongs(term: string, limit = 8): Promise<SaavnCandidate[]> {
  try {
    const searchUrl = `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&cc=in&includeMetaTags=1&n=${limit}&p=1&q=${encodeURIComponent(
      term
    )}`;
    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return [];
    const json = (await response.json()) as {
      results?: Array<{
        id?: string;
        song?: string;
        album?: string;
        year?: string;
        duration?: number | string;
        play_count?: number | string;
        image?: string;
        perma_url?: string;
        primary_artists?: string;
        singers?: string;
        encrypted_media_url?: string;
        '320kbps'?: string | boolean;
      }>;
    };
    const results = Array.isArray(json?.results) ? json.results.slice(0, limit) : [];
    if (results.length === 0) return [];

    const resolved = await Promise.all(
      results.map(async (item): Promise<SaavnCandidate | null> => {
        const title = decodeHtmlEntities((item.song || '').trim());
        const durationSec = Number(item.duration || 0);
        const artists = decodeHtmlEntities(
          (item.primary_artists || item.singers || 'Music').trim()
        );
        if (!title || durationSec < 60 || !item.encrypted_media_url) return null;
        if (containsBlockedContent(`${title} ${artists}`)) return null;

        const preferredBitrate =
          item['320kbps'] === 'true' || item['320kbps'] === true ? '320' : '160';
        const signedAudio = await resolveJioSaavnSignedAudioUrl(
          item.encrypted_media_url,
          preferredBitrate
        );
        if (!signedAudio) return null;

        const img = (item.image || '').replace('150x150', '500x500');
        return {
          id: String(item.id || `${title}-${durationSec}`),
          title,
          artist: artists || 'Music',
          album: decodeHtmlEntities((item.album || '').trim()),
          year: String(item.year || ''),
          durationSec,
          playCount: Number(item.play_count || 0),
          artworkUrl: img,
          fullAudioUrl: signedAudio,
          jioSaavnUrl:
            item.perma_url ||
            `https://www.jiosaavn.com/search/song/${encodeURIComponent(title)}`,
        };
      })
    );

    return resolved.filter((x): x is SaavnCandidate => x !== null);
  } catch {
    return [];
  }
}

async function fetchSaavnFullSongs(term: string, limit = 8): Promise<SaavnCandidate[]> {
  const direct = await fetchDirectJioSaavnSongs(term, limit);
  if (direct.length > 0) return direct;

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

const VERSION_MODIFIER_RULES: Array<{ tag: string; re: RegExp }> = [
  { tag: 'remix', re: /\b(remix|re-?mix|mix|club\s*mix)\b/i },
  { tag: 'lofi', re: /\b(lo-?fi|lofi)\b/i },
  { tag: 'slowed', re: /\b(slowed|slow\s*version|slow\s*motion|slower)\b/i },
  { tag: 'reverb', re: /\breverb\b/i },
  { tag: 'mashup', re: /\b(mashup|mash\s*up)\b/i },
  { tag: 'unplugged', re: /\bunplugged\b/i },
  { tag: 'acoustic', re: /\bacoustic\b/i },
  { tag: 'cover', re: /\bcover\b/i },
  { tag: 'reprise', re: /\breprise\b/i },
  { tag: 'karaoke', re: /\b(karaoke|karoke)\b/i },
  { tag: 'instrumental', re: /\b(instrumental|music\s*only|no\s*vocals?|bgm|theme\s*music|background\s*music|tune|flute|piano|guitar|violin|saxophone|orchestra|whistle)\b/i },
  { tag: '8d', re: /\b8d\b/i },
  { tag: 'ringtone', re: /\bringtone\b/i },
  { tag: 'bhajan', re: /\b(bhajan|aarti|chalisa|mantra|shlok)\b/i },
  { tag: 'parody', re: /\b(parody|shinchan|cartoon|funny\s*version)\b/i },
  { tag: 'dj', re: /\bdj\b/i },
  { tag: 'flip', re: /\bflip\b/i },
  { tag: 'sped', re: /\bsped\s*up\b/i },
  { tag: 'female', re: /\bfemale\s*(version)?\b/i },
  { tag: 'male', re: /\bmale\s*(version)?\b/i },
];

const GENERIC_SONG_NOISE = new Set([
  'song',
  'songs',
  'gaana',
  'gana',
  'full',
  'video',
  'audio',
  'official',
  'lyric',
  'lyrics',
  'lyrical',
  'music',
  'coke',
  'studio',
  'bharat',
  'pakistan',
  'bangla',
  'season',
  'records',
  'series',
  'tseries',
  'sony',
  'zee',
  'saregama',
  'tips',
  'yrf',
  'vevo',
  'youtube',
  'channel',
  'feat',
  'featuring',
  'from',
  'the',
  'and',
  'for',
  'with',
  'version',
  'original',
  'motion',
  'picture',
  'soundtrack',
  'volume',
  'vol',
  'best',
  'hits',
  'hit',
  'collection',
  'india',
  'indian',
  'hindi',
  'punjabi',
  'urdu',
  'bollywood',
  'new',
  'latest',
  'old',
  'hd',
  '4k',
  '8k',
  '1080p',
  'mp3',
  'status',
  'whatsapp',
  'shorts',
  'reel',
  'reels',
  'film',
  'movie',
  'starring',
  'by',
  'x',
  'vs',
  'in',
  'on',
  'at',
  'of',
  'to',
  'a',
  'dance',
  'edit',
]);

function extractVersionModifiers(text: string): Set<string> {
  const out = new Set<string>();
  for (const rule of VERSION_MODIFIER_RULES) {
    if (rule.re.test(text)) {
      out.add(rule.tag);
    }
  }
  return out;
}

function normalizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

function extractCoreTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !GENERIC_SONG_NOISE.has(w));
}

function extractCleanSaavnTitleCore(title: string): string[] {
  const withoutVersionParens = title
    .split('|')[0]
    .replace(/\((from|feat|ft|with|ost|original)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*\]/g, ' ');
  return extractCoreTokens(withoutVersionParens).filter(
    (w) => !VERSION_MODIFIER_RULES.some((r) => r.tag === w)
  );
}

function extractPrimaryTargetTitleCore(rawTitle: string): string[] {
  const cleanedSegment = cleanSongTitleForLookup(rawTitle)
    .split(/\s*[-–—:]\s*/)[0]
    .trim();
  return extractCoreTokens(cleanedSegment || rawTitle).filter(
    (w) => !VERSION_MODIFIER_RULES.some((r) => r.tag === w)
  );
}

function findMatchingSaavnAudio(
  saavnPool: SaavnCandidate[],
  songTitle: string,
  songArtist: string,
  durationSec: number,
  searchHint = ''
): SaavnCandidate | null {
  const targetAllTokens = extractCoreTokens(`${songTitle} ${searchHint}`);
  const targetAllTokenSet = new Set(targetAllTokens);
  const targetPrimaryTitle = extractPrimaryTargetTitleCore(songTitle);
  const targetModifiers = extractVersionModifiers(`${songTitle} ${searchHint}`);
  const targetContextWords = new Set(
    normalizeWords(`${songTitle} ${songArtist}`).filter((w) => !GENERIC_SONG_NOISE.has(w))
  );
  const cleanChannelArtistWords = normalizeWords(cleanArtistForLookup(songArtist)).filter(
    (w) => !GENERIC_SONG_NOISE.has(w)
  );

  let bestMatch: SaavnCandidate | null = null;
  let bestScore = 0;

  for (const cand of saavnPool) {
    // 1. Strict version modifier check (never mix original with remix/lofi/slowed/cover/bhajan/etc.)
    const candModifiers = extractVersionModifiers(`${cand.title} ${cand.album}`);
    let versionMismatch = false;
    for (const cm of candModifiers) {
      if (!targetModifiers.has(cm)) {
        versionMismatch = true;
        break;
      }
    }
    if (!versionMismatch) {
      for (const tm of targetModifiers) {
        if (!candModifiers.has(tm)) {
          versionMismatch = true;
          break;
        }
      }
    }
    if (versionMismatch) continue;

    // 2. Strict candidate title verification: EVERY distinctive core word in candidate title
    // must appear in target title/query so a different song (like "Ishq Bawla" or "Tum Se Hi") never sneaks in.
    const candTitleCore = extractCleanSaavnTitleCore(cand.title);
    if (candTitleCore.length === 0) continue;

    const matchedCandWords = candTitleCore.filter((w) => targetAllTokenSet.has(w)).length;
    const minRequiredCandCoverage =
      candTitleCore.length <= 3 ? candTitleCore.length : Math.ceil(candTitleCore.length * 0.8);
    if (matchedCandWords < minRequiredCandCoverage) continue;

    // Also ensure target's primary song title overlaps cleanly with candidate title/album
    const candTitleAndAlbumSet = new Set(extractCoreTokens(`${cand.title} ${cand.album}`));
    const primaryOverlap = targetPrimaryTitle.filter((w) => candTitleAndAlbumSet.has(w)).length;
    if (targetPrimaryTitle.length > 0 && primaryOverlap === 0) continue;
    if (
      targetPrimaryTitle.length >= 2 &&
      targetPrimaryTitle.length <= 3 &&
      primaryOverlap < targetPrimaryTitle.length - 1
    ) {
      // Allow at most 1 extra artist/movie token if title segment had "Artist - Song", reject completely different multi-word songs
      const candAllSet = new Set(extractCoreTokens(`${cand.title} ${cand.artist} ${cand.album}`));
      const coveredInFull = targetPrimaryTitle.filter((w) => candAllSet.has(w)).length;
      if (coveredInFull < targetPrimaryTitle.length) continue;
    }

    // 3. Artist, album, playCount & duration verification
    const candArtistWords = normalizeWords(cand.artist).filter((w) => !GENERIC_SONG_NOISE.has(w));
    const candAlbumWords = normalizeWords(cand.album).filter((w) => !GENERIC_SONG_NOISE.has(w));

    const artistMatchCount = candArtistWords.filter((w) => targetContextWords.has(w)).length;
    const albumMatchCount = candAlbumWords.filter((w) => targetContextWords.has(w)).length;
    const hasVerifiedCredit = artistMatchCount > 0 || albumMatchCount > 0;

    // If this is a remix/lofi/cover/mashup/dj track, require explicit artist/DJ/album match
    // so we never substitute DJ A's remix with DJ B's remix!
    if (
      (candModifiers.has('remix') ||
        candModifiers.has('lofi') ||
        candModifiers.has('cover') ||
        candModifiers.has('mashup') ||
        candModifiers.has('dj') ||
        candModifiers.has('slowed') ||
        candModifiers.has('flip')) &&
      artistMatchCount === 0 &&
      albumMatchCount === 0
    ) {
      continue;
    }

    // Reject obscure low-play knockoff covers when target didn't explicitly credit that cover artist
    if (artistMatchCount === 0 && cand.playCount < 100000) {
      continue;
    }

    // If YouTube channel itself was a specific artist (not Sony/T-Series/Coke Studio/Lyrics channel) and
    // doesn't match candidate artist or album, require strong title+artist context match inside songTitle
    const channelSoundsLikeRealArtist =
      cleanChannelArtistWords.length > 0 &&
      !/\b(lofi|lyrics|lyrical|status|revibe|slowed|mix|club|beats)\b/i.test(songArtist);
    if (
      channelSoundsLikeRealArtist &&
      !candArtistWords.some((w) => cleanChannelArtistWords.includes(w)) &&
      artistMatchCount === 0 &&
      albumMatchCount === 0
    ) {
      continue;
    }

    const durationDiff = durationSec > 0 ? Math.abs(cand.durationSec - durationSec) : 0;
    if (!hasVerifiedCredit) {
      // Never cross-match two different songs that merely share the same title!
      continue;
    }
    if (durationSec > 0) {
      const maxOfficialDiff =
        artistMatchCount >= 1 && cand.playCount >= 1000000 && candModifiers.size === 0 ? 105 : 20;
      if (durationDiff > maxOfficialDiff) continue;
    }

    const score =
      matchedCandWords * 4 +
      primaryOverlap * 3 +
      artistMatchCount * 6 +
      albumMatchCount * 4 +
      (durationSec > 0 ? (durationDiff <= 8 ? 5 : durationDiff <= 22 ? 2 : 0) : 0) +
      (cand.playCount >= 1000000 ? 4 : cand.playCount >= 200000 ? 2 : 0);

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
    const rawMods = extractVersionModifiers(rawUserQuery);
    const wantsAltVersion =
      rawMods.has('instrumental') ||
      rawMods.has('karaoke') ||
      rawMods.has('slowed') ||
      rawMods.has('reverb') ||
      rawMods.has('lofi') ||
      rawMods.has('8d') ||
      rawMods.has('ringtone');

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
      if (!wantsAltVersion) {
        const titleMods = extractVersionModifiers(title);
        if (
          titleMods.has('instrumental') ||
          titleMods.has('karaoke') ||
          titleMods.has('slowed') ||
          titleMods.has('reverb') ||
          titleMods.has('8d') ||
          titleMods.has('ringtone')
        ) {
          continue;
        }
      }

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
    const { text } = await runFastGenerateContent(
      {
        contents: `User searched for a song using casual typing, typos, Hinglish, Urdu, Hindi, or partial lyrics: "${rawQuery}".
Return 1 to 3 clean, accurate music search queries (exact song title + artist name) to find this song in a global music catalog (like Bollywood, Punjabi, Urdu, Pakistani, English, Arabic, K-pop, classics, etc.).`,
        config: {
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
      },
      [
        { model: FAST_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 5000 },
      ]
    );
    const parsed = JSON.parse(text || '{}') as { queries?: string[] };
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

    const [ytResults, initialSaavnResults, inTracks] = await Promise.all([
      fetchYoutubeFullSongs(ytSearchTerm, rawQuery, 12),
      fetchSaavnFullSongs(saavnQuery, 8),
      fetchItunesTracks(saavnQuery, 'IN', 8),
    ]);

    // Enrich Saavn pool using primary artist hints from iTunes (e.g. "Kesariya" -> "Kesariya Arijit Singh")
    let saavnResults = [...initialSaavnResults];
    const queryHasTopPopularMatch = initialSaavnResults.some(
      (s) =>
        s.playCount >= 500000 &&
        extractCleanSaavnTitleCore(s.title).every((w) =>
          extractCoreTokens(saavnQuery).includes(w)
        )
    );
    if (!queryHasTopPopularMatch && inTracks.length > 0) {
      const topTrack = inTracks[0];
      const cleanTrackTitle = cleanSongTitleForLookup(topTrack.trackName || saavnQuery)
        .split(/\s*[-–—:(]\s*/)[0]
        .trim();
      const leadArtists = (topTrack.artistName || '')
        .split(/[,&]/)
        .map((a) => a.trim())
        .filter((a) => a.length >= 3)
        .slice(0, 2);
      if (cleanTrackTitle && leadArtists.length > 0) {
        const extraBatches = await Promise.all(
          leadArtists.map((art) => fetchSaavnFullSongs(`${cleanTrackTitle} ${art}`, 6))
        );
        const dedupedSaavn = new Map<string, SaavnCandidate>();
        for (const item of [...initialSaavnResults, ...extraBatches.flat()]) {
          if (!dedupedSaavn.has(item.id)) dedupedSaavn.set(item.id, item);
        }
        saavnResults = Array.from(dedupedSaavn.values());
      }
    }

    const seen = new Map<string, NormalizedSong>();
    const addYoutube = (items: YoutubeCandidate[], audioPool: SaavnCandidate[], hint = saavnQuery) => {
      for (const c of items) {
        const song = mapYoutubeCandidateToSong(c);
        const matchedAudio = findMatchingSaavnAudio(
          audioPool,
          c.title,
          c.channel,
          c.durationSec,
          hint
        );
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
        for (let i = 0; i < smartYtBatches.length; i++) {
          addYoutube(smartYtBatches[i], mergedSaavn, smartQueries[i] || saavnQuery);
        }
      }
    }

    // Surface verified exact-match official 320kbps Saavn tracks (only when they truly match the user's query!)
    const queryCoreTokens = extractCoreTokens(saavnQuery);
    const queryModifiers = extractVersionModifiers(saavnQuery);
    const matchedAudioUrlsAlready = new Set(
      Array.from(seen.values())
        .map((s) => s.fullAudioUrl)
        .filter((u): u is string => Boolean(u))
    );
    const officialSaavn = saavnResults
      .filter((s) => {
        if (s.playCount < 100000) return false;
        const candMods = extractVersionModifiers(`${s.title} ${s.album}`);
        for (const cm of candMods) {
          if (!queryModifiers.has(cm)) return false;
        }
        const titleCore = extractCleanSaavnTitleCore(s.title);
        const fullCore = new Set(extractCoreTokens(`${s.title} ${s.artist} ${s.album}`));
        if (titleCore.length === 0) return false;
        const nonModifierQueryWords = queryCoreTokens.filter(
          (w) => !VERSION_MODIFIER_RULES.some((r) => r.tag === w)
        );
        if (nonModifierQueryWords.length === 0) return false;
        const matchedQueryCount = nonModifierQueryWords.filter((w) => fullCore.has(w)).length;
        const titleOverlapCount = titleCore.filter((w) => nonModifierQueryWords.includes(w)).length;
        return (
          matchedQueryCount >= Math.ceil(nonModifierQueryWords.length * 0.75) &&
          titleOverlapCount >= Math.min(2, titleCore.length)
        );
      })
      .sort((a, b) => b.playCount - a.playCount);

    const seenOfficialKeys = new Set<string>();
    const unrepresentedOfficial = officialSaavn.filter((s) => {
      if (matchedAudioUrlsAlready.has(s.fullAudioUrl)) return false;
      const key = `${extractCleanSaavnTitleCore(s.title).join(' ')}::${normalizeWords(s.artist).slice(0, 2).join(' ')}`;
      if (seenOfficialKeys.has(key)) return false;
      seenOfficialKeys.add(key);
      return true;
    });
    if (unrepresentedOfficial.length > 0) {
      const topOfficial = unrepresentedOfficial.slice(0, 4).map((s): NormalizedSong => {
        const cleanSearch = `${s.title} ${s.artist}`.slice(0, 120);
        const candTitleCore = extractCleanSaavnTitleCore(s.title);
        const matchedYt = ytResults.find((yt) => {
          const ytCore = extractCoreTokens(yt.title);
          return (
            candTitleCore.every((w) => ytCore.includes(w)) &&
            Math.abs(yt.durationSec - s.durationSec) <= 20
          );
        });
        return {
          id: `saavn-${s.id}`,
          title: s.title,
          artist: s.artist,
          album: s.album || 'Official Full Audio',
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

function cleanSongTitleForLookup(rawTitle: string): string {
  return rawTitle
    .split('|')[0]
    .replace(/\([^)]*(official|video|audio|lyrics|lyrical|full\s*song|4k|hd|remix|unplugged|version|feat\.?|ft\.?)[^)]*\)/gi, ' ')
    .replace(/\[[^\]]*(official|video|audio|lyrics|4k|hd|full)[^\]]*\]/gi, ' ')
    .replace(/\b(official\s*music\s*video|official\s*video|official\s*audio|full\s*video|full\s*song|lyrical\s*video|lyrics\s*video|4k\s*video|hd\s*video|youtube)\b/gi, ' ')
    .replace(/\s*[-–—]\s*$/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanArtistForLookup(rawArtist: string): string {
  return rawArtist
    .replace(
      /\b(t-?series|sony|zee|saregama|tips|yrf|speed|desi|studio|vevo|official|music|records|india|topic|channel|productions|entertainment)\b/gi,
      ' '
    )
    .replace(/\s*[-–—]\s*$/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

app.post('/api/songs/resolve-full', async (req, res) => {
  const { title, artist, durationMs, videoId } = req.body as {
    title?: string;
    artist?: string;
    durationMs?: number;
    videoId?: string;
  };
  const rawTitle = (title || '').trim();
  const rawArtist = (artist || '').trim();
  const query = `${rawTitle} ${rawArtist}`.trim();
  if (!query) {
    res.status(400).json({ error: 'Song title is required.' });
    return;
  }
  if (evaluateContentSafety(query).blocked) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }
  try {
    const cleanTitle = cleanSongTitleForLookup(rawTitle) || rawTitle;
    const shortTitle = cleanTitle.split(/\s*[-–—:]\s*/)[0].trim() || cleanTitle;
    const cleanArtist = cleanArtistForLookup(rawArtist);
    const titleArtistHints = rawTitle
      .split('|')
      .slice(1)
      .flatMap((seg) => seg.split(/[,&]/))
      .map((s) => cleanArtistForLookup(s))
      .filter((s) => s.length >= 3 && s.split(/\s+/).length <= 3)
      .slice(0, 2);

    const saavnQueries = Array.from(
      new Set(
        [
          `${cleanTitle} ${cleanArtist}`.trim(),
          ...titleArtistHints.map((h) => `${shortTitle} ${h}`.trim()),
          cleanTitle,
          shortTitle,
        ].filter((q) => q.length >= 2)
      )
    ).slice(0, 4);

    const expectedDurationSec =
      typeof durationMs === 'number' && durationMs > 0 ? Math.round(durationMs / 1000) : 0;

    const [matches, ...saavnBatches] = await Promise.all([
      videoId
        ? Promise.resolve([] as YoutubeCandidate[])
        : fetchYoutubeFullSongs(`${cleanTitle} ${cleanArtist} full song`.trim(), query, 3),
      ...saavnQueries.map((sq) => fetchSaavnFullSongs(sq, 6)),
    ]);

    const saavnMap = new Map<string, SaavnCandidate>();
    for (const cand of saavnBatches.flat()) {
      if (!saavnMap.has(cand.id)) saavnMap.set(cand.id, cand);
    }
    const saavnPool = Array.from(saavnMap.values());

    const best = matches[0];
    const targetDurationSec = expectedDurationSec || best?.durationSec || 0;

    // Strictly match against the EXACT song title, artist, version, and duration — never fall back to saavnPool[0]!
    const matchedSaavn = findMatchingSaavnAudio(
      saavnPool,
      rawTitle,
      rawArtist,
      targetDurationSec,
      ''
    );

    if (!videoId && !best && !matchedSaavn) {
      res.status(404).json({ error: 'Is song ka exact matching stream nahi mil paya.' });
      return;
    }

    res.json({
      videoId: videoId || best?.videoId,
      fullAudioUrl: matchedSaavn?.fullAudioUrl,
      durationText:
        expectedDurationSec > 0
          ? formatSecondsToDuration(expectedDurationSec)
          : best?.durationText || (matchedSaavn ? formatSecondsToDuration(matchedSaavn.durationSec) : undefined),
      durationMs:
        expectedDurationSec > 0
          ? expectedDurationSec * 1000
          : best
            ? best.durationSec * 1000
            : matchedSaavn
              ? matchedSaavn.durationSec * 1000
              : undefined,
      youtubeUrl: videoId
        ? `https://www.youtube.com/watch?v=${videoId}`
        : best
          ? `https://www.youtube.com/watch?v=${best.videoId}`
          : undefined,
      ytMusicUrl: videoId
        ? `https://music.youtube.com/watch?v=${videoId}`
        : best
          ? `https://music.youtube.com/watch?v=${best.videoId}`
          : undefined,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

function isAllowedAudioHost(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (parsed.port && parsed.port !== '443') return null;
    const host = parsed.hostname.toLowerCase();
    // Block IP literals or private hosts
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(':') || host === 'localhost') {
      return null;
    }
    const allowed =
      host === 'saavncdn.com' ||
      host.endsWith('.saavncdn.com') ||
      host === 'audio-ssl.itunes.apple.com';
    if (!allowed) return null;
    return parsed;
  } catch {
    return null;
  }
}

app.get('/api/songs/audio-proxy', async (req, res) => {
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  let targetUrl = isAllowedAudioHost(rawUrl);
  if (!targetUrl) {
    res.status(400).json({ error: 'Sirf verified music audio links hi save kiye ja sakte hain.' });
    return;
  }

  try {
    const reqHeaders: Record<string, string> = {
      'User-Agent': 'SmartZoneMusicSaver/1.0',
    };
    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range : '';
    if (rangeHeader) {
      reqHeaders.Range = rangeHeader;
    }

    let upstreamRes: Response | null = null;
    for (let hop = 0; hop < 3; hop++) {
      const candidateRes = await fetch(targetUrl.toString(), {
        redirect: 'manual',
        signal: AbortSignal.timeout(20000),
        headers: reqHeaders,
      });
      if (candidateRes.status >= 300 && candidateRes.status < 400) {
        const location = candidateRes.headers.get('location');
        if (!location) break;
        const resolved = isAllowedAudioHost(new URL(location, targetUrl).toString());
        if (!resolved) {
          res.status(400).json({ error: 'Audio redirect host allowed nahi hai.' });
          return;
        }
        targetUrl = resolved;
        continue;
      }
      upstreamRes = candidateRes;
      break;
    }

    if (!upstreamRes || (!upstreamRes.ok && upstreamRes.status !== 206)) {
      res.status(502).json({ error: 'Gane ki audio file abhi download nahi ho payi.' });
      return;
    }

    const contentLength = Number(upstreamRes.headers.get('content-length') || 0);
    const MAX_AUDIO_BYTES = 30 * 1024 * 1024;
    if (contentLength > MAX_AUDIO_BYTES) {
      res.status(413).json({ error: 'Audio file size limit se badi hai.' });
      return;
    }

    const contentType = (upstreamRes.headers.get('content-type') || 'audio/mp4').toLowerCase();
    if (
      !contentType.startsWith('audio/') &&
      !contentType.startsWith('video/mp4') &&
      !contentType.startsWith('application/octet-stream')
    ) {
      res.status(400).json({ error: 'Valid audio file nahi mili.' });
      return;
    }

    res.status(upstreamRes.status);
    res.setHeader('Content-Type', contentType.split(';')[0]);
    if (contentLength > 0) {
      res.setHeader('Content-Length', String(contentLength));
    }
    const contentRange = upstreamRes.headers.get('content-range');
    if (contentRange) {
      res.setHeader('Content-Range', contentRange);
    }
    res.setHeader('Accept-Ranges', upstreamRes.headers.get('accept-ranges') || 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    if (upstreamRes.body) {
      const nodeStream = Readable.fromWeb(upstreamRes.body as unknown as import('stream/web').ReadableStream);
      let streamedBytes = 0;
      nodeStream.on('data', (chunk: Buffer) => {
        streamedBytes += chunk.length;
        if (streamedBytes > MAX_AUDIO_BYTES) {
          nodeStream.destroy(new Error('Audio limit exceeded'));
        }
      });
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.end();
        }
      });
      nodeStream.pipe(res);
      return;
    }

    const arrayBuf = await upstreamRes.arrayBuffer();
    if (arrayBuf.byteLength > MAX_AUDIO_BYTES) {
      res.status(413).json({ error: 'Audio file size limit se badi hai.' });
      return;
    }
    res.setHeader('Content-Length', String(arrayBuf.byteLength));
    res.send(Buffer.from(arrayBuf));
  } catch {
    if (!res.headersSent) {
      res.status(502).json({ error: 'Audio save karte waqt network error aa gaya.' });
    } else {
      res.end();
    }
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
    const startedAt = Date.now();
    usageCounters.visionAnalyses += 1;
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    const cacheKey = getAnalysisCacheKey('vision', {
      imgHash: crypto.createHash('sha1').update(cleanBase64).digest('hex'),
      mimeType: mimeType || 'image/jpeg',
      question: (question || '').trim().toLowerCase(),
    });
    const cached = readAnalysisCache(cacheKey);
    if (cached) {
      res.json({ ...cached, elapsedMs: Math.max(1, Date.now() - startedAt), cached: true });
      return;
    }

    const promptText = question?.trim()
      ? `Analyze this image quickly and accurately for Computer Vision ML inspection and answer: "${question.trim()}". Provide a crisp Hinglish/English summary.`
      : 'Analyze this image quickly and accurately for Computer Vision ML inspection: classify the main scene, detect key visible objects (up to 6) with confidence percentage (0-100), extract readable OCR text if any, identify dominant colors, and suggest concise classification tags.';

    const { text: visionJson } = await runFastGenerateContent(
      {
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
      },
      [
        { model: FAST_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 10000 },
        { model: BALANCED_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 13000 },
      ]
    );

    const parsed = JSON.parse(visionJson || '{}') as {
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

    const result = {
      scene: parsed.scene || 'General Scene',
      summary: parsed.summary || 'Image analyzed.',
      objects: Array.isArray(parsed.objects) ? parsed.objects : [],
      dominantColors: Array.isArray(parsed.dominantColors) ? parsed.dominantColors : [],
      ocrText: parsed.ocrText || '',
      tags: Array.isArray(parsed.tags) ? parsed.tags : [],
    };
    writeAnalysisCache(cacheKey, result);
    res.json({ ...result, elapsedMs: Date.now() - startedAt, cached: false });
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
    const startedAt = Date.now();
    usageCounters.nlpAnalyses += 1;
    const cleanText = text.trim();
    const cacheKey = getAnalysisCacheKey('nlp', cleanText.toLowerCase());
    const cached = readAnalysisCache(cacheKey);
    if (cached) {
      res.json({ ...cached, elapsedMs: Math.max(1, Date.now() - startedAt), cached: true });
      return;
    }

    const { text: nlpJson } = await runFastGenerateContent(
      {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `Perform crisp, accurate NLP analysis on the following text (English, Hindi, Hinglish, or Urdu-mixed).
Extract language, sentiment (Positive / Negative / Neutral / Mixed), sentimentScore (-1.0 to 1.0), user intent, keywords, named entities (Person, Org, Location, Date, Concept, Product), concise summary, and a friendly Hinglish explanation.

Text:
"""
${cleanText}
"""`,
              },
            ],
          },
        ],
        config: {
          safetySettings: SAFETY_SETTINGS,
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
      },
      [
        { model: FAST_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 8000 },
        { model: BALANCED_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 12000 },
      ]
    );

    const parsed = JSON.parse(nlpJson || '{}') as {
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

    const result = {
      language: parsed.language || 'Unknown',
      sentiment: parsed.sentiment || 'Neutral',
      sentimentScore: typeof parsed.sentimentScore === 'number' ? parsed.sentimentScore : 0,
      intent: parsed.intent || 'Informational',
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      entities: Array.isArray(parsed.entities) ? parsed.entities : [],
      summary: parsed.summary || '',
      hinglishExplanation: parsed.hinglishExplanation || '',
    };
    writeAnalysisCache(cacheKey, result);
    res.json({ ...result, elapsedMs: Date.now() - startedAt, cached: false });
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
    const startedAt = Date.now();
    usageCounters.mlRuns += 1;
    const cleanTopic = topic.trim();
    const cacheKey = getAnalysisCacheKey('ml_assist', { topic: cleanTopic.toLowerCase(), taskType: taskType || 'python_sklearn' });
    const cached = readAnalysisCache(cacheKey);
    if (cached) {
      res.json({ ...cached, elapsedMs: Math.max(1, Date.now() - startedAt), cached: true });
      return;
    }

    const { text: mlJson } = await runFastGenerateContent(
      {
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `You are a senior Machine Learning engineer helping a user inside Hassaan ML Lab.
Mode: ${modeLabel}
User Problem/Topic: "${cleanTopic}"

Return:
1. Short clear title
2. Crisp Hinglish + English explanation (accurate, practical; never say "Namaste", use "Hello" if greeting)
3. List of 2-4 recommended ML algorithms/models
4. Clean, complete runnable Python code snippet (no markdown backticks inside JSON string, pure code)
5. 3 practical training/tuning tips`,
              },
            ],
          },
        ],
        config: {
          safetySettings: SAFETY_SETTINGS,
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
      },
      [
        { model: FAST_MODEL, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 12000 },
        { model: BALANCED_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 14000 },
      ]
    );

    const parsed = JSON.parse(mlJson || '{}') as {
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

    const result = {
      title: parsed.title || 'ML Pipeline',
      explanation: (parsed.explanation || '').replace(/\bnamaste\b/gi, 'Hello'),
      recommendedModels: Array.isArray(parsed.recommendedModels) ? parsed.recommendedModels : [],
      codeSnippet: parsed.codeSnippet || '',
      tips: Array.isArray(parsed.tips) ? parsed.tips : [],
    };
    writeAnalysisCache(cacheKey, result);
    res.json({ ...result, elapsedMs: Date.now() - startedAt, cached: false });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Voice Audio Transcription fallback for mic input (supports Hindi, Hinglish, Urdu, English)
app.post('/api/voice-transcribe', async (req, res) => {
  const { audioBase64, mimeType } = req.body as {
    audioBase64?: string;
    mimeType?: string;
  };
  if (!audioBase64 || typeof audioBase64 !== 'string') {
    res.status(400).json({ error: 'Audio data is required.' });
    return;
  }
  try {
    const ai = getAiClient();
    const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType || 'audio/webm',
              data: cleanBase64,
            },
          },
          {
            text: 'Transcribe exactly what the speaker said in natural Hinglish, Hindi, Urdu, or English. Return only the spoken words cleanly with no extra commentary.',
          },
        ],
      },
    });
    const transcript = (response.text || '').trim();
    if (containsBlockedContent(transcript)) {
      res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
      return;
    }
    res.json({ transcript });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

type StudioToolType = 'question_paper' | 'thesis' | 'project_analyze' | 'book' | 'study_extra' | 'khutbah';

interface KhutbahConfigPayload {
  khutbahType?: string;
  islamicMonth?: string;
  islamicDay?: string;
  arabicStyle?: 'pure_arabic' | 'arabic_urdu' | 'arabic_hinglish' | 'arabic_english';
  durationTone?: string;
}

function getCurrentHijriDateLabel(): string {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date());
  } catch {
    return new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
}

app.post('/api/studio/generate', async (req, res) => {
  const {
    toolType,
    topic,
    details,
    language,
    level,
    marksOrLength,
    includeAnswerKey,
    extraMode,
    sourceContent,
    khutbahConfig,
  } = req.body as {
    toolType?: StudioToolType;
    topic?: string;
    details?: string;
    language?: string;
    level?: string;
    marksOrLength?: string;
    includeAnswerKey?: boolean;
    extraMode?: string;
    sourceContent?: string;
    khutbahConfig?: KhutbahConfigPayload;
  };

  const validTypes: StudioToolType[] = [
    'question_paper',
    'thesis',
    'project_analyze',
    'book',
    'study_extra',
    'khutbah',
  ];
  if (!toolType || !validTypes.includes(toolType)) {
    res.status(400).json({ error: 'Sahi Studio tool chunein (Question Paper, Thesis, Project Analyze, Book, Khutbah, ya Study Tool).' });
    return;
  }

  const cleanTopic = typeof topic === 'string' ? topic.trim() : '';
  const cleanDetails = typeof details === 'string' ? details.trim() : '';
  const cleanSource = typeof sourceContent === 'string' ? sourceContent.trim().slice(0, 40000) : '';
  const cleanLang = typeof language === 'string' && language.trim() ? language.trim() : 'English';
  const cleanLevel = typeof level === 'string' && level.trim() ? level.trim() : 'Standard Academic';
  const cleanMarksOrLen =
    typeof marksOrLength === 'string' && marksOrLength.trim() ? marksOrLength.trim() : '';

  if (!cleanTopic && !cleanSource && toolType !== 'khutbah') {
    res.status(400).json({ error: 'Kripya topic, subject, ya project content zaroor likhein.' });
    return;
  }

  const safetyCheckPayload = `${cleanTopic}\n${cleanDetails}\n${cleanSource}`;
  if (evaluateContentSafety(safetyCheckPayload).blocked) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }

  let studioTaskInstructions = '';
  if (toolType === 'question_paper') {
    studioTaskInstructions = `You are an expert Academic Examiner and Question Paper Setter.
Create a complete, print-ready, realistic Question Paper with these specifications:
- Subject / Topic: ${cleanTopic}
- Class / Degree / Board: ${cleanLevel}
- Marks & Time Pattern: ${cleanMarksOrLen || '80 Marks · 3 Hours'}
- Language of Paper: ${cleanLang}
- Extra Syllabus / Focus Instructions: ${cleanDetails || 'Cover core syllabus concepts evenly across easy, medium, and analytical levels.'}
- Include Answer Key: ${includeAnswerKey !== false ? 'YES — append a clean "---" divider followed by "## Answer Key & Marking Scheme" at the bottom with accurate solutions and mark breakdown.' : 'NO — generate ONLY the Question Paper without answers.'}

Formatting rules:
- Start with a clean Markdown H1 Title ('# Subject Examination Paper') and metadata block (Class/Board, Time Allowed, Maximum Marks, General Instructions).
- Organize cleanly into **Section A (Multiple Choice Questions with a, b, c, d options)**, **Section B (Very Short / Objective Questions)**, **Section C (Short Answer Questions)**, and **Section D (Long Answer / Case-Study / Numerical Questions)** with [Marks] written clearly beside every question.
- Ensure zero greeting fluff, zero "Namaste", and authentic exam-grade quality.`;
  } else if (toolType === 'thesis') {
    studioTaskInstructions = `You are a Senior Academic Research Supervisor & Thesis Author.
Write a comprehensive, scholarly, well-structured Thesis / Research Paper draft:
- Thesis Topic / Title: ${cleanTopic}
- Academic Level / Degree: ${cleanLevel}
- Target Depth / Scope: ${cleanMarksOrLen || 'Full 5-Chapter Academic Thesis Draft'}
- Language: ${cleanLang}
- Research Focus / Hypothesis / Methodology Notes: ${cleanDetails || 'Include strong academic structure, clear objectives, methodology, findings framework, and citations.'}
${cleanSource ? `\nReference Material / Existing Draft Notes provided by User:\n"""\n${cleanSource}\n"""\n` : ''}

Structure required:
1. '# [Formal Academic Title]' + Subtitle/Degree Metadata
2. '## Abstract' & '**Keywords:**'
3. '## Chapter 1: Introduction' (Background, Problem Statement, Research Objectives, Research Questions, Scope)
4. '## Chapter 2: Literature Review' (Theoretical Background, Prior Work Synthesis, Research Gap)
5. '## Chapter 3: Research Methodology & Design' (Research Approach, Data/Tools, Validation Metrics, Ethical Considerations)
6. '## Chapter 4: Analysis, Implementation & Discussion' (Structured Findings, Comparative Insights, Discussion)
7. '## Chapter 5: Conclusion & Future Scope'
8. '## References' (Proper APA/IEEE-style bibliography entries clearly marked as scholarly/illustrative format).`;
  } else if (toolType === 'project_analyze') {
    studioTaskInstructions = `You are a Principal Software & Academic Project Reviewer + Viva Examiner.
Perform a thorough, honest, deeply practical analysis of the user's project:
- Project Name / Title: ${cleanTopic || 'Uploaded Project'}
- Category / Stack / Domain: ${cleanLevel}
- Focus of Review: ${cleanMarksOrLen || 'Complete Technical, Structural & Viva Audit'}
- Additional Context from User: ${cleanDetails || 'Identify strengths, bugs/weaknesses, security or design gaps, and prepare viva questions.'}

Project Content / Code / Report / Files to Analyze:
"""
${cleanSource || cleanTopic}
"""

Output in **${cleanLang}** (keep technical terms crisp and understandable) using these exact Markdown sections:
1. '# Project Analysis Report: [Project Name]'
2. '## 1. Executive Overview & Core Architecture'
3. '## 2. Project Scorecard & Readiness Ratings' (Rate Clarity, Architecture/Logic, Completeness, Security/Reliability, Presentation out of 10 with brief reasons)
4. '## 3. Key Strengths (Kya Accha Hai)'
5. '## 4. Critical Gaps, Bugs & Improvements Needed (Kahan Kami Hai)' — cite concrete issues observed in the provided code/text.
6. '## 5. Step-by-Step Upgrade Roadmap' (Prioritized P0, P1, P2 improvements)
7. '## 6. Top Viva / Examiner / Interview Questions & Model Answers' (7 realistic questions with concise, confident answers).`;
  } else if (toolType === 'book') {
    studioTaskInstructions = `You are an accomplished Author & Book Editor.
Write a rich, engaging, cleanly formatted multi-chapter Book / eBook manuscript:
- Book Title / Subject: ${cleanTopic}
- Author / Genre / Audience: ${cleanLevel}
- Book Length / Chapters: ${cleanMarksOrLen || '5 Detailed Chapters'}
- Language: ${cleanLang}
- Author's Outline / Style / Key Themes: ${cleanDetails || 'Write engagingly with real examples, storytelling clarity, and actionable chapter takeaways.'}

Formatting rules:
- Start with '# [Book Title]', Subtitle, Author credit (if mentioned in details/level, otherwise Smart Zone Studio Author), and a clean '## Table of Contents'.
- Follow with '## Preface / Introduction'.
- Write the requested number of numbered chapters ('## Chapter 1: ...', '## Chapter 2: ...', etc.) with rich prose, concrete illustrations/examples, and '**Chapter Key Takeaways**' bullet points at the end of each chapter.
- End with '## Conclusion / Final Words'.`;
  } else if (toolType === 'khutbah') {
    const todayHijri = getCurrentHijriDateLabel();
    const kType = (khutbahConfig?.khutbahType || 'jumuah').trim();
    const kMonth = (khutbahConfig?.islamicMonth || '').trim() || `Current Hijri Month (${todayHijri})`;
    const kDay = (khutbahConfig?.islamicDay || '').trim() || todayHijri;
    const kStyle = khutbahConfig?.arabicStyle || 'arabic_hinglish';
    const kDuration = (khutbahConfig?.durationTone || cleanMarksOrLen || 'Standard Mimbar Khutbah (12–15 minutes)').trim();

    const typeDesc =
      kType === 'eid_fitr'
        ? 'Eid-ul-Fitr Khutbah (خُطْبَةُ عِيدِ الْفِطْرِ) — MUST begin with authentic Takbeerat-e-Eid (اللَّهُ أَكْبَرُ اللَّهُ أَكْبَرُ لَا إِلَهَ إِلَّا اللَّهُ وَاللَّهُ أَكْبَرُ اللَّهُ أَكْبَرُ وَلِلَّهِ الْحَمْدُ), express gratitude for Ramadan, emphasize Zakat-ul-Fitr, brotherhood, forgiveness, and steadfastness after Ramadan.'
        : kType === 'eid_adha'
          ? 'Eid-ul-Adha Khutbah (خُطْبَةُ عِيدِ الْأَضْحَى) — MUST begin with authentic Takbeerat-e-Tashreeq, highlight the legacy of Prophet Ibrahim & Ismail (AS), Taqwa & sincerity behind Qurbani (Surah Al-Hajj 22:37), unity, and helping the poor.'
          : kType === 'nikah'
            ? 'Sunnah Nikah Khutbah (خُطْبَةُ النِّكَاحِ) — MUST follow the exact Prophetic Khutbah al-Hajah followed by the 3 Quranic Nikah verses (Al-Nisa 4:1, Aal-e-Imran 3:102, Al-Ahzab 33:70-71), authentic marriage Ahadith on love/mercy/rights (Surah Ar-Rum 30:21), and the Sunnah Du\'a (بَارَكَ اللَّهُ لَكَ وَبَارَكَ عَلَيْكَ وَجَمَعَ بَيْنَكُمَا فِي خَيْرٍ).'
            : kType === 'ramadan'
              ? 'Ramadan / Taraweeh / Shab-e-Qadr Khutbah (خُطْبَةُ شَهْرِ رَمَضَانَ) — Focus deeply on Taqwa, Quran recitation, Qiyam-ul-Layl, charity, and spiritual transformation tailored to the selected day/Ashra.'
              : kType === 'special'
                ? 'Special Hijri Occasion / General Islamic Khutbah tailored precisely to the selected Islamic Month, Day, and Topic.'
                : 'Friday Jumu\'ah Khutbah (خُطْبَةُ الْجُمُعَةِ) — Strictly follow the classic 2-part Sunnah Mimbar structure (الْخُطْبَةُ الْأُولَى -> [جَلْسَةٌ خَفِيفَةٌ بَيْنَ الْخُطْبَتَيْنِ] -> الْخُطْبَةُ الثَّانِيَةُ + أَقِمِ الصَّلَاةَ).';

    const styleInstructions =
      kStyle === 'pure_arabic'
        ? 'OUTPUT LANGUAGE: Pure, eloquent Classical Arabic (الفصحى) ONLY from start to finish, with complete Harakat / Tashkeel (الضبط بالتشكيل الكامل: الفتحة والكسرة والضمة والسكون والشدة والتنوين) so it can be recited directly from the Mimbar without a single grammatical or pronunciation error. Do NOT mix Hinglish/English explanations outside brief bracketed reference names if needed.'
        : kStyle === 'arabic_urdu'
          ? 'OUTPUT LANGUAGE: Complete Mimbar Arabic Khutbah with FULL Harakat / Tashkeel first in each section, paired cleanly with accurate, respectful **Urdu (اردو)** translation & explanation right beneath each section (including exact Urdu translation of every Quranic Ayah & Hadith).'
          : kStyle === 'arabic_english'
            ? 'OUTPUT LANGUAGE: Complete Mimbar Arabic Khutbah with FULL Harakat / Tashkeel in each section, paired cleanly with clear, dignified **English** translation & congregation summary beneath each section.'
            : 'OUTPUT LANGUAGE: Complete Mimbar Arabic Khutbah with FULL Harakat / Tashkeel in each section, paired cleanly with easy, respectful **Hindi / Hinglish** explanation beneath each section (so both Mimbar Arabic recitation and congregation Bayan are crystal clear).';

    studioTaskInstructions = `You are a Highly Learned Islamic Scholar, Arabic Grammarian (النحو والصرف), and Experienced Khatib.
Compose a complete, flawless, deeply inspiring Islamic Khutbah with zero grammatical, factual, or scriptural errors.

SPECIFICATIONS:
- Khutbah Category: ${typeDesc}
- Islamic Hijri Month: ${kMonth}
- Specific Day / Occasion: ${kDay} (Today's Hijri calendar context: ${todayHijri})
- Main Topic / Theme: ${cleanTopic || `Virtues & Lessons of ${kMonth} and ${kDay}`}
- Target Mimbar Length: ${kDuration}
- Extra Khatib Instructions / Audience Notes: ${cleanDetails || 'Balance Quranic majesty, Prophetic mercy, and practical everyday moral action.'}
- ${styleInstructions}

STRICT SCHOLARLY & ACCURACY MANDATES (NON-NEGOTIABLE):
1. QURANIC VERIFICATION: Every Quranic Ayah MUST be 100% verbatim accurate with full Tashkeel, enclosed cleanly (e.g., ﴿...﴾) and followed immediately by its exact Surah name and Ayah number (e.g., [سورة آل عمران: ١٠٢]). NEVER alter, merge, or paraphrase Quranic verses.
2. HADITH VERIFICATION: Every Hadith MUST be 100% authentic (Sahih or Hasan from Sahih al-Bukhari, Sahih Muslim, Sunan at-Tirmidhi, Sunan Abi Dawood, Sunan an-Nasa'i, or Musnad Ahmad) directly relevant to the topic/month/day, with accurate Arabic Matn + full Harakat + exact book citation (e.g., [رَوَاهُ الْبُخَارِيُّ وَمُسْلِمٌ]). NEVER invent or guess a Hadith or include weak/fabricated narrations.
3. ARABIC GRAMMAR & TASHKEEL PERFECTION: All Arabic text MUST use impeccable Classical Arabic (الفصحى) with full, accurate Harakat / I'rab (التشكيل الصحيح التام: زبر، زیر، پیش، شدّ، تنوین) so any Imam/Khatib can recite aloud from the Mimbar smoothly without hesitation.
4. TOPIC, MONTH & DAY RELEVANCE: Seamlessly weave the spiritual significance of **${kMonth}** and **${kDay}** together with **${cleanTopic || kDay}** — every Ayah and Hadith must connect directly to the topic and occasion.
5. SUNNAH KHUTBAH STRUCTURE:
   - Title heading ('# ...') + short metadata line (Khutbah Type, Hijri Month, Day/Occasion).
   - '## الْخُطْبَةُ الْأُولَى' (Authentic Khutbah al-Hajah: إِنَّ الْحَمْدَ لِلَّهِ نَحْمَدُهُ وَنَسْتَعِينُهُ وَنَسْتَغْفِرُهُ... الشهادتان، الصلاة على النبي ﷺ، الوصية بتقوى الله، ثم الموضوع بالآيات القرآنية والأحاديث النبوية، ويُختَم بـ: أَقُولُ قَوْلِي هَذَا وَأَسْتَغْفِرُ اللَّهَ لِي وَلَكُمْ...).
   - Clear separator: '**[جَلْسَةٌ خَفِيفَةٌ بَيْنَ الْخُطْبَتَيْنِ — Short Sitting Pause]**'
   - '## الْخُطْبَةُ الثَّانِيَةُ' (الحمد لله، الشهادتان، الصلاة الإبراهيمية على النبي ﷺ، التذكير الجامع، الدعاء الجامع لأمة الإسلام بالخير والبركة والمغفرة، وختامًا: ﴿إِنَّ اللَّهَ يَأْمُرُ بِالْعَدْلِ وَالْإِحْسَانِ...﴾ [النحل: ٩٠]، وَأَقِمِ الصَّلَاةَ).
   - At the bottom (if helpful): '## مَرَاجِعُ الْآيَاتِ وَالْأَحَادِيثِ (Verified Quran & Hadith References)' listing every cited Surah:Ayah and Hadith book reference clearly.
6. Never include any greeting like "Namaste" or casual chatbot chatter. Output ONLY the clean, complete, print-ready Khutbah.`;
  } else {
    const modeName =
      extraMode === 'notes_summary'
        ? 'High-Yield Exam Revision Notes & Cheat Sheet'
        : extraMode === 'lesson_plan'
          ? 'Structured Study Timetable & Lesson Plan'
          : extraMode === 'ppt_outline'
            ? 'Complete Presentation Slide Deck Outline (10–12 Slides)'
            : 'Formal Assignment / Practical Lab Report';

    studioTaskInstructions = `You are an Expert Academic Coach & Curriculum Designer.
Create a complete **${modeName}**:
- Topic / Subject: ${cleanTopic}
- Class / Level: ${cleanLevel}
- Scope / Target Size: ${cleanMarksOrLen || 'Complete Detailed Output'}
- Language: ${cleanLang}
- Instructions / Requirements: ${cleanDetails || 'Make it well-organized, practical, and easy to print or revise.'}
${cleanSource ? `\nSource Text / Notes to Transform:\n"""\n${cleanSource}\n"""\n` : ''}

Produce clean, well-structured Markdown headings, bullet lists, tables/formulas/code blocks where helpful, and zero greeting fluff.`;
  }

  try {
    usageCounters.studioDocsGenerated += 1;
    const ai = getAiClient();

    const attempts: FastAttempt[] =
      toolType === 'khutbah'
        ? [
            { model: BALANCED_MODEL, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 18000 },
            { model: FAST_MODEL, thinkingLevel: ThinkingLevel.MEDIUM, timeoutMs: 16000 },
            { model: FAST_MODEL, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 14000 },
          ]
        : [
            { model: FAST_MODEL, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 14000 },
            { model: BALANCED_MODEL, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 18000 },
            { model: FAST_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 12000 },
          ];

    let generatedText = '';
    let lastError: unknown = null;

    for (let i = 0; i < attempts.length; i++) {
      if (i > 0) {
        await new Promise((r) => setTimeout(r, 250));
      }
      const attempt = attempts[i];
      try {
        const response = await withAiTimeout(
          getFastAiClient().models.generateContent({
            model: attempt.model,
            contents: [{ role: 'user', parts: [{ text: studioTaskInstructions }] }],
            config: {
              systemInstruction:
                toolType === 'khutbah'
                  ? 'You are an expert Islamic scholar and Arabic Fusha Khutbah author. Quote Quranic verses and Sahih Ahadith with 100% accuracy and full Arabic diacritics (Tashkeel). Follow strict content safety policies.'
                  : 'You are Smart Zone Academic & Book Studio. Deliver thorough, accurate, cleanly formatted Markdown documents ready for study, printing, or editing. Never say "Namaste". Follow strict content safety policies.',
              safetySettings: SAFETY_SETTINGS,
              thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
            },
          }),
          attempt.timeoutMs
        );
        const candidate = (response.text || '').trim();
        if (candidate) {
          generatedText = candidate.replace(/\bnamaste\b/gi, 'Hello');
          lastError = null;
          break;
        }
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (/SAFETY|PROHIBITED_CONTENT|BLOCKED/i.test(msg)) {
          res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
          return;
        }
      }
    }

    if (lastError && !generatedText) {
      throw lastError;
    }

    if (!generatedText) {
      res.status(502).json({ error: 'Document generate nahi ho paya. Thoda detail badhakar dobara try karein.' });
      return;
    }

    if (containsBlockedContent(generatedText)) {
      res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
      return;
    }

    const firstHeadingMatch = generatedText.match(/^#\s+(.+)$/m);
    const derivedTitle = firstHeadingMatch
      ? firstHeadingMatch[1].trim()
      : cleanTopic || 'Generated Document';
    const wordCount = generatedText.split(/\s+/).filter(Boolean).length;

    res.json({
      toolType,
      title: derivedTitle,
      content: generatedText,
      wordCount,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// =========================================================================
// SUNO-STYLE FREE AI SONG & TUNE COMPOSER (gemini-4-hydrogen + gemini-3.8-flash-tts)
// =========================================================================
app.post('/api/songs/ai-compose', async (req, res) => {
  const body = req.body as {
    referenceSong?: string;
    topic?: string;
    language?: string;
    voiceMode?: 'male' | 'female' | 'duet';
    moodOverride?: string;
  };

  const referenceSong = (body.referenceSong || '').trim();
  const topic = (body.topic || '').trim();
  const language = (body.language || 'Hinglish').trim() || 'Hinglish';
  const voiceMode: 'male' | 'female' | 'duet' =
    body.voiceMode === 'female' || body.voiceMode === 'duet' ? body.voiceMode : 'male';
  const moodOverride = (body.moodOverride || '').trim();

  if (!topic) {
    res.status(400).json({ error: 'Kripya topic likhein jis par naya gana banana hai.' });
    return;
  }

  const combinedInput = `${referenceSong} ${topic} ${moodOverride}`.trim();
  if (containsBlockedContent(combinedInput)) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }

  try {
    usageCounters.aiChatCalls += 1;
    const ai = getAiClient();

    // Look up optional reference song metadata for tempo/genre context
    let refTrackHint = '';
    if (referenceSong) {
      const itunesMatches = await fetchItunesTracks(referenceSong, 'IN', 2);
      if (itunesMatches.length > 0) {
        const m = itunesMatches[0];
        refTrackHint = `Catalog Match for Reference Song: "${m.trackName}" by ${m.artistName} (Genre: ${m.primaryGenreName || 'Bollywood/Pop'}, Year: ${(m.releaseDate || '').slice(0, 4)}).`;
      }
    }

    const blueprintPrompt = `You are a master Bollywood, Sufi, Punjabi, and Global Music Director, Lyricist & Composer.
The user wants a brand-new original song inspired by the exact tune vibe, groove, tempo, rhythm meter, and musical feel of:
- Reference Song / Tune Style: "${referenceSong || 'Modern Bollywood Romantic Groove'}"
${refTrackHint ? `- ${refTrackHint}` : ''}
- New Song Topic: "${topic}"
- Lyrics Language: "${language}" (Write authentic, poetic, super-catchy, singable lines!)
- Vocalist Setup: "${voiceMode}"
- Extra Vibe / Notes: "${moodOverride || 'Match the exact energy, beat feel, and syllable rhythm of the reference song.'}"

RULES:
1. Write 100% ORIGINAL lyrics strictly about "${topic}" — NEVER copy copyrighted lyrics from the reference song, ONLY match its rhythmic syllable flow, meter, energy, tempo, and harmonic mood so the new words fit seamlessly on that style of tune!
2. Choose accurate musical theory parameters that match the reference song's vibe:
   - bpm: realistic integer between 68 and 142
   - keyRoot: one of "C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"
   - scaleType: one of "major", "minor", "phrygian", "mixolydian" (use "phrygian" for Sufi/Qawwali/intense Desi feels, "mixolydian" for Punjabi/Bhangra/Folk grooves)
   - genreStyle: one of "bollywood_romantic", "punjabi_beat", "sufi_qawwali", "lofi_chill", "hiphop_rap", "upbeat_pop", "retro_90s"
   - chords: exactly 4 chord symbols in that key (e.g. ["Am", "F", "C", "G"] or ["D", "Bm", "G", "A"])
   - melodyDegrees: array of exactly 16 integers (-1 for musical rest, or 0 to 7 representing scale degrees of the catchy hook melody inspired by the reference tune's rise & fall!)
   - bassDegrees: array of exactly 8 integers (0 to 7) matching the bass groove
3. Create 4 sections in "sections":
   - "Mukhda (Chorus)" (4 catchy hook lines)
   - "Antara 1 (Verse 1)" (4 expressive lines)
   - "Bridge / Pre-Chorus" (2–3 soaring lines)
   - "Antara 2 & Outro" (3–4 memorable closing lines)
4. Create "vocalLines" (4 to 6 short rhythmic lines totaling ~550–800 characters covering the Chorus + Verse 1 so the AI singer performs the catchy core clearly within ~25–35 seconds). Use commas, em-dashes, and line breaks for natural singing cadence. If voiceMode is "duet", alternate speaker "SingerA" (Male) and "SingerB" (Female). Never write stage directions inside vocalLines[].text like "(music plays)".
5. Create "vocalStylePrompt": concise singing direction for the vocal synthesizer matching the reference song's exact emotion, tempo, and style (e.g. "Warm soulful melodic Indian playback singer, rhythmic expressive phrasing at 104 BPM").
6. Never include the word "Namaste".`;

    const blueprintResponse = await withAiTimeout(
      getFastAiClient().models.generateContent({
        model: FAST_MODEL,
        contents: [{ role: 'user', parts: [{ text: blueprintPrompt }] }],
        config: {
          safetySettings: SAFETY_SETTINGS,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            styleSummary: { type: Type.STRING },
            bpm: { type: Type.INTEGER },
            keyRoot: { type: Type.STRING },
            scaleType: { type: Type.STRING },
            genreStyle: { type: Type.STRING },
            chords: { type: Type.ARRAY, items: { type: Type.STRING } },
            melodyDegrees: { type: Type.ARRAY, items: { type: Type.INTEGER } },
            bassDegrees: { type: Type.ARRAY, items: { type: Type.INTEGER } },
            vocalStylePrompt: { type: Type.STRING },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  sectionName: { type: Type.STRING },
                  lines: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['sectionName', 'lines'],
              },
            },
            vocalLines: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  speaker: { type: Type.STRING },
                  text: { type: Type.STRING },
                },
                required: ['speaker', 'text'],
              },
            },
          },
          required: [
            'title',
            'styleSummary',
            'bpm',
            'keyRoot',
            'scaleType',
            'genreStyle',
            'chords',
            'melodyDegrees',
            'bassDegrees',
            'vocalStylePrompt',
            'sections',
            'vocalLines',
          ],
          },
        },
      }),
      14000
    );

    const parsedPlan = JSON.parse((blueprintResponse.text || '{}').trim()) as {
      title?: string;
      styleSummary?: string;
      bpm?: number;
      keyRoot?: string;
      scaleType?: string;
      genreStyle?: string;
      chords?: string[];
      melodyDegrees?: number[];
      bassDegrees?: number[];
      vocalStylePrompt?: string;
      sections?: Array<{ sectionName: string; lines: string[] }>;
      vocalLines?: Array<{ speaker: string; text: string }>;
    };

    const allowedGenres = new Set([
      'bollywood_romantic',
      'punjabi_beat',
      'sufi_qawwali',
      'lofi_chill',
      'hiphop_rap',
      'upbeat_pop',
      'retro_90s',
    ]);
    const allowedScales = new Set(['major', 'minor', 'phrygian', 'mixolydian']);
    const allowedRoots = new Set(['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']);

    const cleanBpm = Math.min(148, Math.max(66, Math.round(Number(parsedPlan.bpm) || 100)));
    const cleanRoot = allowedRoots.has(parsedPlan.keyRoot || '') ? (parsedPlan.keyRoot as string) : 'D';
    const cleanScale = allowedScales.has(parsedPlan.scaleType || '')
      ? (parsedPlan.scaleType as 'major' | 'minor' | 'phrygian' | 'mixolydian')
      : 'minor';
    const cleanGenre = allowedGenres.has(parsedPlan.genreStyle || '')
      ? (parsedPlan.genreStyle as string)
      : 'bollywood_romantic';
    const cleanChords =
      Array.isArray(parsedPlan.chords) && parsedPlan.chords.length >= 4
        ? parsedPlan.chords.slice(0, 4)
        : ['Dm', 'Bb', 'F', 'C'];
    const cleanMelody =
      Array.isArray(parsedPlan.melodyDegrees) && parsedPlan.melodyDegrees.length >= 8
        ? parsedPlan.melodyDegrees.slice(0, 16).map((n) => (Number.isFinite(n) ? Math.max(-1, Math.min(8, Math.round(n))) : 0))
        : [0, 2, 4, 2, 5, 4, 2, 0, 2, 3, 4, 5, 4, 2, 1, 0];
    while (cleanMelody.length < 16) {
      cleanMelody.push(cleanMelody[cleanMelody.length % 8] ?? 0);
    }
    const cleanBass =
      Array.isArray(parsedPlan.bassDegrees) && parsedPlan.bassDegrees.length >= 4
        ? parsedPlan.bassDegrees.slice(0, 8).map((n) => (Number.isFinite(n) ? Math.max(0, Math.min(7, Math.round(n))) : 0))
        : [0, 0, 5, 5, 3, 3, 4, 4];
    while (cleanBass.length < 8) {
      cleanBass.push(cleanBass[cleanBass.length % 4] ?? 0);
    }

    const cleanSections =
      Array.isArray(parsedPlan.sections) && parsedPlan.sections.length > 0
        ? parsedPlan.sections.map((s) => ({
            sectionName: String(s.sectionName || 'Verse').replace(/\bnamaste\b/gi, 'Hello'),
            lines: Array.isArray(s.lines)
              ? s.lines.map((l) => String(l).replace(/\bnamaste\b/gi, 'Hello')).filter(Boolean)
              : [],
          }))
        : [{ sectionName: 'Mukhda', lines: [topic] }];

    const vocalLinesList =
      Array.isArray(parsedPlan.vocalLines) && parsedPlan.vocalLines.length > 0
        ? parsedPlan.vocalLines.map((v) => ({
            speaker: v.speaker === 'SingerB' ? 'SingerB' : 'SingerA',
            text: String(v.text || '').replace(/\bnamaste\b/gi, 'Hello').trim(),
          })).filter((v) => v.text.length > 0)
        : [{ speaker: 'SingerA', text: cleanSections[0]?.lines.join(', ') || topic }];

    const vocalStylePrompt =
      (parsedPlan.vocalStylePrompt || 'Melodic expressive playback singer performing rhythmically with emotion').trim();

    // Step 2: Generate Expressive Vocal WAV via Gemini 3.8 TTS (v1beta)
    let vocalAudioBase64 = '';
    let vocalMimeType = 'audio/wav';
    let vocalWarning = '';

    try {
      const ttsAi = getTtsAiClient();

      if (voiceMode === 'duet') {
        const singerAText = vocalLinesList
          .filter((_, idx) => idx % 2 === 0)
          .map((l) => l.text)
          .join(' ... ');
        const singerBText = vocalLinesList
          .filter((_, idx) => idx % 2 === 1)
          .map((l) => l.text)
          .join(' ... ');

        const partALine = `SingerA: ${singerAText || vocalLinesList[0]?.text || topic}`;
        const partBLine = `SingerB: ${singerBText || vocalLinesList[vocalLinesList.length - 1]?.text || topic}`;

        const ttsRes = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: partALine.slice(0, 500),
                  speechMetadata: {
                    speaker: 'SingerA',
                    style: `Male vocalist: ${vocalStylePrompt}`,
                  },
                } as unknown as { text: string },
                {
                  text: partBLine.slice(0, 500),
                  speechMetadata: {
                    speaker: 'SingerB',
                    style: `Female vocalist: ${vocalStylePrompt}`,
                  },
                } as unknown as { text: string },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: 'SingerA',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } },
                  },
                  {
                    speaker: 'SingerB',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
                  },
                ],
              },
            },
          },
        });

        const audioPart = ttsRes.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
        if (audioPart?.inlineData?.data) {
          vocalAudioBase64 = audioPart.inlineData.data;
          vocalMimeType = audioPart.inlineData.mimeType || 'audio/wav';
        }
      } else {
        const combinedVocalScript = vocalLinesList
          .map((l) => l.text)
          .join('\n')
          .slice(0, 850);
        const voiceName = voiceMode === 'female' ? 'Kore' : 'Charon';

        const ttsAttempts: Array<'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts'> = [
          'gemini-3.8-flash-tts',
          'gemini-3.8-flash-lite-tts',
        ];

        for (const ttsModel of ttsAttempts) {
          try {
            const ttsRes = await ttsAi.models.generateContent({
              model: ttsModel,
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: combinedVocalScript,
                      speechMetadata: {
                        style: `${voiceMode === 'female' ? 'Female' : 'Male'} singer: ${vocalStylePrompt}`,
                      },
                    } as unknown as { text: string },
                  ],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              },
            });
            const audioPart = ttsRes.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
            if (audioPart?.inlineData?.data) {
              vocalAudioBase64 = audioPart.inlineData.data;
              vocalMimeType = audioPart.inlineData.mimeType || 'audio/wav';
              break;
            }
          } catch {
            // Try lite TTS fallback on transient error
          }
        }
      }
    } catch (ttsErr) {
      console.warn('Vocal TTS warning (continuing with instrumental mix):', ttsErr);
      vocalWarning = 'AI instrumental tune aur lyrics taiyaar hain (abhi voice synth busy tha, music studio mix play ho raha hai).';
    }

    res.json({
      id: `ai-song-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: String(parsedPlan.title || `${topic} (${referenceSong || 'Original'})`).trim(),
      referenceSong: referenceSong || 'Original Studio Tune',
      topic,
      language,
      voiceMode,
      styleSummary: String(
        parsedPlan.styleSummary ||
          `Inspired by ${referenceSong || 'Bollywood Groove'} · ${cleanBpm} BPM · ${cleanRoot} ${cleanScale}`
      ).trim(),
      bpm: cleanBpm,
      keyRoot: cleanRoot,
      scaleType: cleanScale,
      genreStyle: cleanGenre,
      chords: cleanChords,
      melodyDegrees: cleanMelody,
      bassDegrees: cleanBass,
      vocalStylePrompt,
      sections: cleanSections,
      vocalAudioBase64: vocalAudioBase64 || undefined,
      vocalMimeType: vocalAudioBase64 ? vocalMimeType : undefined,
      vocalWarning: !vocalAudioBase64
        ? vocalWarning || 'Instrumental tune aur lyrics taiyaar hain.'
        : undefined,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// =========================================================================
// ALFIYYAT IBN MALIK (SHARH IBN 'AQIL + MINHAT AL-JALIL) EXAM TUTOR
// Reads exact scanned pages directly from the 4 attached PDF volumes
// =========================================================================
const ALFIYYAH_PDF_META: Record<1 | 2 | 3 | 4, { filename: string; totalPages: number; summary: string }> = {
  1: {
    filename: 'shakeel1_d19910e3.pdf',
    totalPages: 400,
    summary: 'Part 1: Khutbah (10-12), Al-Kalam (13-27), Al-Murab wal-Mabni (28-85), Nakirah & Marifah/Damir/Alam/Isharah/Mawsul/Al (86-187), Al-Ibtida/Mubtada-Khabar (188-260), Kana (261-300), Ma/La/Lata/In (301-321), Afal al-Muqarabah (322-344), Inna wa Akhawatuha (345-392)',
  },
  2: {
    filename: 'shakeel2_c8904aa1.pdf',
    totalPages: 302,
    summary: 'Part 2: La li-Nafy al-Jins (5-27), Zanna wa Akhawatuha (28-63), Alama wa Ara (64-73), Al-Fail (74-110), Naib al-Fail (111-127), Ishtighal (128-144), Taaddi wa Luzum (145-156), Tanazu (157-168), Maful Mutlaq (169-184), Maful Lahu (185-190), Maful Fihi (191-201), Maful Maahu (202-208), Istithna (209-241), Hal (242-285), Tamyiz (286-296)',
  },
  3: {
    filename: 'shakeel3_fb517441.pdf',
    totalPages: 352,
    summary: 'Part 3: Huruf al-Jarr (3-41), Idafah & Mudaf ila Ya (42-92), Imal Masdar/Ism Fail/Maf’ul (93-122), Abniyat Masadir/Sifah Mushabbahah (123-146), Taajjub (147-159), Nima/Bisa (160-173), Afal al-Tafdil (174-189), Tawabi: Nat/Tawkid/Atf/Badal (190-254), Nida/Istighathah/Nudbah/Tarkhim/Ikhtisas/Tahdhir (255-301), Asma al-Afal/Nuna al-Tawkid/Ma la Yansarif (302-340)',
  },
  4: {
    filename: 'shakeel4_5415b7ce.pdf',
    totalPages: 344,
    summary: 'Part 4: Irab al-Fil Nawasib/Jawazim/Law/Amma/Ikhbar (3-66), Adad (67-81), Kam/Kadha/Hikayah/Tanith (82-98), Maqsur/Mamdud/Jam Taksir (99-138), Tasghir/Nasab (139-169), Waqf/Imalah/Tasrif/Wasl/Ibdal/Idgham (170-256), Takmilah Tasrif al-Afal (257-322), Fihris al-Shawahid (323-338)',
  },
};

const alfiyyahPdfCache = new Map<number, PDFDocument>();

async function loadAlfiyyahPdfDoc(part: 1 | 2 | 3 | 4): Promise<PDFDocument | null> {
  const cached = alfiyyahPdfCache.get(part);
  if (cached) return cached;
  const meta = ALFIYYAH_PDF_META[part];
  const filePath = path.join(__dirname, 'public', 'assets', 'aistudio', meta.filename);
  if (!fs.existsSync(filePath)) return null;
  const bytes = await fs.promises.readFile(filePath);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  alfiyyahPdfCache.set(part, doc);
  return doc;
}

async function sliceAlfiyyahPagesBase64(
  part: 1 | 2 | 3 | 4,
  centerPage: number,
  radiusBefore = 2,
  radiusAfter = 5
): Promise<{ base64: string; startPage: number; endPage: number; totalPages: number } | null> {
  try {
    const srcDoc = await loadAlfiyyahPdfDoc(part);
    if (!srcDoc) return null;
    const totalPages = srcDoc.getPageCount();
    const safeCenter = Math.max(1, Math.min(totalPages, Math.round(centerPage || 1)));
    const startPage = Math.max(1, safeCenter - radiusBefore);
    const endPage = Math.min(totalPages, safeCenter + radiusAfter);

    const outDoc = await PDFDocument.create();
    const indices: number[] = [];
    for (let p = startPage; p <= endPage; p++) {
      indices.push(p - 1);
    }
    const copied = await outDoc.copyPages(srcDoc, indices);
    for (const page of copied) {
      outDoc.addPage(page);
    }
    const pdfBytes = await outDoc.save();
    return {
      base64: Buffer.from(pdfBytes).toString('base64'),
      startPage,
      endPage,
      totalPages,
    };
  } catch (err) {
    console.warn('Alfiyyah PDF slice warning:', err);
    return null;
  }
}

function getAlfiyyahLanguageInstruction(lang: string): string {
  if (lang === 'urdu') {
    return 'Explain clearly in clean, scholarly Roman-Urdu / Urdu-friendly script (with full Arabic diacritics for every Arabic word, bayt, and tarkib).';
  }
  if (lang === 'arabic_urdu') {
    return 'Give Arabic technical terms & rules alongside clear Urdu script explanations (اردو + عربی اصطلاحات) with complete Harakat on every Arabic line.';
  }
  if (lang === 'english') {
    return 'Explain clearly in scholarly academic English alongside exact Arabic grammatical terminology (with full Harakat on all Arabic verses & tarkib).';
  }
  return 'Explain in crystal-clear, exam-oriented Hinglish / simple Urdu (Roman script) with exact Arabic grammatical terms and FULL Harakat (Zabar, Zer, Pesh, Shadd, Tanwin) on all Arabic verses, words, and Tarkib.';
}

app.get('/api/alfiyyah/page-pdf', async (req, res) => {
  const partNum = Number(req.query.part || 1);
  const pageNum = Number(req.query.page || 1);
  const part: 1 | 2 | 3 | 4 =
    partNum === 2 || partNum === 3 || partNum === 4 ? partNum : 1;
  const slice = await sliceAlfiyyahPagesBase64(part, Math.max(1, pageNum), 1, 3);
  if (!slice) {
    res.status(404).json({ error: 'Alfiyyah PDF page nahi mil paya.' });
    return;
  }
  const buf = Buffer.from(slice.base64, 'base64');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="alfiyyah-jild${part}-p${slice.startPage}-${slice.endPage}.pdf"`);
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(buf);
});

app.post('/api/alfiyyah/teach', async (req, res) => {
  const body = req.body as {
    part?: number | 'auto';
    pageNumber?: number;
    baytOrQuery?: string;
    outputLanguage?: string;
    focusMode?: 'full_exam' | 'tarkib_only' | 'ikhtilaf_only' | 'shawahid_only' | 'viva_qa';
  };

  const rawQuery = (body.baytOrQuery || '').trim();
  const rawPage = Number(body.pageNumber || 0);
  const requestedPart =
    body.part === 1 || body.part === 2 || body.part === 3 || body.part === 4 ? body.part : 'auto';
  const outputLanguage = (body.outputLanguage || 'hinglish').trim();
  const focusMode = body.focusMode || 'full_exam';

  if (!rawQuery && (!rawPage || rawPage < 1)) {
    res.status(400).json({ error: 'Koi She’r (Bayt), Shahid, Bab ya Page number likhein.' });
    return;
  }

  if (rawQuery && evaluateContentSafety(rawQuery).blocked) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }

  try {
    usageCounters.aiChatCalls += 1;
    const ai = getAiClient();

    let resolvedPart: 1 | 2 | 3 | 4 = requestedPart === 'auto' ? 1 : requestedPart;
    let resolvedPage = rawPage > 0 ? Math.round(rawPage) : 0;
    let resolvedChapter = '';

    // Step 1: If part is auto or pageNumber is missing, locate exact Volume, Book Page & Bab first
    if (requestedPart === 'auto' || resolvedPage <= 0) {
      try {
        const locatorPrompt = `Locate this Alfiyyat Ibn Malik / Sharh Ibn 'Aqil couplet, poetic shahid, or grammar topic inside the 4-volume Dar al-Turath (Muhammad Muhyi al-Din Abd al-Hamid) edition:
${Object.entries(ALFIYYAH_PDF_META)
  .map(([p, m]) => `Volume ${p}: ${m.summary}`)
  .join('\n')}

User query / couplet (may be Arabic, Roman transliteration, Hinglish, or partial): "${rawQuery}"
${requestedPart !== 'auto' ? `User specified Volume/Part: ${requestedPart}` : ''}

Return the exact Part (1-4), approximate printed book page number inside that volume, and Chapter/Bab name.`;

        const { text: locText } = await runFastGenerateContent(
          {
            contents: [{ role: 'user', parts: [{ text: locatorPrompt }] }],
            config: {
              safetySettings: SAFETY_SETTINGS,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  part: { type: Type.INTEGER },
                  bookPage: { type: Type.INTEGER },
                  chapterTitle: { type: Type.STRING },
                },
                required: ['part', 'bookPage', 'chapterTitle'],
              },
            },
          },
          [{ model: FAST_MODEL, thinkingLevel: ThinkingLevel.MINIMAL, timeoutMs: 6000 }]
        );
        const locJson = JSON.parse(locText || '{}') as {
          part?: number;
          bookPage?: number;
          chapterTitle?: string;
        };
        if (requestedPart === 'auto' && (locJson.part === 1 || locJson.part === 2 || locJson.part === 3 || locJson.part === 4)) {
          resolvedPart = locJson.part;
        }
        if (resolvedPage <= 0 && typeof locJson.bookPage === 'number' && locJson.bookPage > 0) {
          resolvedPage = Math.min(ALFIYYAH_PDF_META[resolvedPart].totalPages, Math.round(locJson.bookPage));
        }
        if (locJson.chapterTitle) {
          resolvedChapter = String(locJson.chapterTitle).trim();
        }
      } catch {
        // Fallback default page if locator fails
      }
    }

    if (resolvedPage <= 0) {
      resolvedPage = resolvedPart === 1 ? 13 : 5;
    }

    // Step 2: Slice real PDF pages from the attached Sharh Ibn 'Aqil volume
    const pdfSlice = await sliceAlfiyyahPagesBase64(resolvedPart, resolvedPage, 2, 5);

    const focusDesc =
      focusMode === 'tarkib_only'
        ? 'FOCUS: Give EXTRA DEEP word-by-word Tarkib, Harakat, Awamil, Mahall-e-I’rab, and Darurat al-Shi’r / Qafiyah notes.'
        : focusMode === 'ikhtilaf_only'
          ? 'FOCUS: Emphasize Nahwi Ikhtilafat (Basri vs. Kufi, Sibawayh, Al-Akhfash, Ibn Malik, Ibn Aqil, Al-Kisa’i, Al-Farra’) with exact Dalail.'
          : focusMode === 'shawahid_only'
            ? 'FOCUS: Give complete Shahid-e-Shi’ri breakdown — Poet (Sha’ir), Qabilah/context, Mufid Lughat, full I’rab of the verse, and exact Mahall al-Istishhad + Minhat al-Jalil footnotes.'
            : focusMode === 'viva_qa'
              ? 'FOCUS: Prepare for Oral Viva & Written Exam — give 6–8 tricky examiner questions with crisp, high-scoring model answers and common student traps.'
              : 'FULL EXAM LECTURE: Teach completely from start to finish like an expert Dars-e-Nizami / University Ustad preparing the student for 100% exam marks and clearing every doubt.';

    const langInst = getAlfiyyahLanguageInstruction(outputLanguage);

    const teacherPrompt = `You are a Master Ustad of Arabic Nahw, Sarf, and **Sharh Ibn 'Aqil 'ala Alfiyyat Ibn Malik** (with *Minhat al-Jalil* by Shaykh Muhammad Muhyi al-Din 'Abd al-Hamid).

${pdfSlice ? `Attached are the actual scanned pages (PDF pages ${pdfSlice.startPage}–${pdfSlice.endPage} of Part ${resolvedPart}) from the student's uploaded *Sharh Ibn 'Aqil* book (including *Minhat al-Jalil* footnotes and any handwritten margin annotations). Inspect these attached pages carefully first so every citation, footnote, and rule matches the student's exact textbook!` : ''}

Student Request:
- Selected Book: Sharh Ibn 'Aqil — Jild ${resolvedPart} (Part ${resolvedPart})${resolvedPage ? `, around Page ${resolvedPage}` : ''}
${resolvedChapter ? `- Probable Bab/Chapter: ${resolvedChapter}` : ''}
- User's Bayt / Shahid / Question: "${rawQuery || `Explain the main couplet(s) and Sharh on Part ${resolvedPart}, Page ${resolvedPage}`}"
- ${focusDesc}
- ${langInst}

TEACHING STRUCTURE (Use clean Markdown headings so the student can revise for exams effortlessly):
1. **# Exact Maqam & Bayt (Full Harakat)** — Quote the exact Arabic Bayt / Shahid with full Tashkeel, Volume number, Bab name, and printed Page number seen in the attached PDF.
2. **## 1. Lafzi aur Ba-Muhawara Tarjama** — Clear word-by-word meanings + smooth translation.
3. **## 2. Asl Nahwi / Sarfi Qa’idah, Shurut aur Ihtirazat** — Every condition (*Shart*), exception (*Mustathna*), and why Ibn Malik chose each specific word in the couplet (explain what would go wrong if a condition is missing).
4. **## 3. Mukammal Tarkib aur I’rab (Bayt & Misal)** — Step-by-step grammatical analysis (*Mubtada, Khabar, Fa’il, Muta’alliq, Mahall, Muqaddar I’rab*) matching *Minhat al-Jalil*.
5. **## 4. Ikhtilafat (Basri vs. Kufi / Sibawayh / Ibn Malik) & Shawahid** — Exact scholarly disagreements, *Mahall al-Istishhad* of poetic verses, and notable *Minhat al-Jalil* points.
6. **## 5. Shakk Duur Karne Wale Points & Exam Questions** — Common confusions students face in exams + 3–5 likely Viva / Exam questions with concise model answers.

Rules:
- Never say "Namaste".
- Never fabricate book page numbers or footnotes; if the exact couplet is slightly outside the attached ${pdfSlice ? `pages ${pdfSlice.startPage}–${pdfSlice.endPage}` : 'pages'}, state clearly which exact printed page/Bab it belongs to and teach accurately from Sharh Ibn 'Aqil.`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (pdfSlice) {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: pdfSlice.base64,
        },
      });
    }
    parts.push({ text: teacherPrompt });

    const attempts: FastAttempt[] = [
      { model: BALANCED_MODEL, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 18000 },
      { model: FAST_MODEL, thinkingLevel: ThinkingLevel.MEDIUM, timeoutMs: 16000 },
      { model: FAST_MODEL, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 14000 },
    ];

    let lessonMarkdown = '';
    let lastError: unknown = null;

    for (let i = 0; i < attempts.length; i++) {
      if (i > 0) await new Promise((r) => setTimeout(r, 250));
      const attempt = attempts[i];
      try {
        const response = await withAiTimeout(
          getFastAiClient().models.generateContent({
            model: attempt.model,
            contents: [{ role: 'user', parts }],
            config: {
              systemInstruction:
                'You are a world-class Arabic Nahw & Alfiyyah Ibn Malik teacher. Provide completely accurate, structured, doubt-free exam lessons grounded in Sharh Ibn Aqil and Minhat al-Jalil.',
              safetySettings: SAFETY_SETTINGS,
              thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
            },
          }),
          attempt.timeoutMs
        );
        const text = (response.text || '').trim();
        if (text) {
          lessonMarkdown = text.replace(/\bnamaste\b/gi, 'Hello');
          lastError = null;
          break;
        }
      } catch (err) {
        lastError = err;
      }
    }

    if (lastError && !lessonMarkdown) {
      throw lastError;
    }

    if (!lessonMarkdown) {
      res.status(502).json({ error: 'Lesson taiyaar nahi ho paya. Thoda saaf she’r ya page number likh kar dobara try karein.' });
      return;
    }

    res.json({
      part: resolvedPart,
      pageNumber: resolvedPage,
      pdfStartPage: pdfSlice?.startPage || resolvedPage,
      pdfEndPage: pdfSlice?.endPage || resolvedPage,
      totalPdfPages: ALFIYYAH_PDF_META[resolvedPart].totalPages,
      chapterTitle: resolvedChapter || `Jild ${resolvedPart} · Page ${resolvedPage}`,
      lessonMarkdown,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/alfiyyah/doubt', async (req, res) => {
  const body = req.body as {
    part?: number;
    pageNumber?: number;
    baytOrQuery?: string;
    lessonMarkdown?: string;
    history?: Array<{ role: 'user' | 'model'; text: string }>;
    doubtQuestion?: string;
    outputLanguage?: string;
  };

  const doubtQuestion = (body.doubtQuestion || '').trim();
  if (!doubtQuestion) {
    res.status(400).json({ error: 'Apna shakk ya sawal likhein.' });
    return;
  }
  if (evaluateContentSafety(doubtQuestion).blocked) {
    res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE, blocked: true });
    return;
  }

  const part: 1 | 2 | 3 | 4 =
    body.part === 2 || body.part === 3 || body.part === 4 ? body.part : 1;
  const pageNumber = Math.max(1, Math.round(Number(body.pageNumber || 1)));
  const outputLanguage = (body.outputLanguage || 'hinglish').trim();
  const langInst = getAlfiyyahLanguageInstruction(outputLanguage);

  try {
    usageCounters.aiChatCalls += 1;
    const ai = getAiClient();
    const pdfSlice = await sliceAlfiyyahPagesBase64(part, pageNumber, 1, 3);

    const historyBlock = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .map((m) => `${m.role === 'user' ? 'Student' : 'Ustad'}: ${m.text}`)
          .join('\n')
      : '';

    const doubtPrompt = `You are a patient, deeply knowledgeable Ustad of **Sharh Ibn 'Aqil 'ala Alfiyyat Ibn Malik**.
The student has a specific doubt ("shakk") while studying Jild ${part}, around Page ${pageNumber}.
Topic / Bayt being studied: "${body.baytOrQuery || `Jild ${part} Page ${pageNumber}`}"

Summary of main lesson already taught:
${(body.lessonMarkdown || '').slice(0, 4500)}

${historyBlock ? `Recent Q&A:\n${historyBlock}\n` : ''}
Student's Specific Doubt ("Shakk"):
"${doubtQuestion}"

Instructions:
- ${langInst}
- Clear their EXACT doubt directly from Sharh Ibn 'Aqil & Minhat al-Jalil with zero hand-waving.
- Give 1–2 concrete Arabic examples with full Harakat to make the distinction 100% clear for exams.
- If they ask about Tarkib, I'rab, Qira'at, Ikhtilaf, or Shawahid, break down the exact grammatical reason.
- Never say "Namaste".`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (pdfSlice) {
      parts.push({
        inlineData: {
          mimeType: 'application/pdf',
          data: pdfSlice.base64,
        },
      });
    }
    parts.push({ text: doubtPrompt });

    const { text: doubtText } = await runFastGenerateContent(
      {
        contents: [{ role: 'user', parts }],
        config: {
          systemInstruction:
            'You are a patient Alfiyyah Ibn Malik & Sharh Ibn Aqil exam tutor. Answer follow-up doubts with crystal-clear grammatical precision.',
          safetySettings: SAFETY_SETTINGS,
        },
      },
      [
        { model: BALANCED_MODEL, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 16000 },
        { model: FAST_MODEL, thinkingLevel: ThinkingLevel.MEDIUM, timeoutMs: 14000 },
        { model: FAST_MODEL, thinkingLevel: ThinkingLevel.LOW, timeoutMs: 12000 },
      ]
    );

    const answer = doubtText.trim().replace(/\bnamaste\b/gi, 'Hello');
    if (!answer) {
      res.status(502).json({ error: 'Jawab taiyaar nahi ho paya. Dobara poochein.' });
      return;
    }

    res.json({ answer });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// =========================================================================
// ANIMATED FILM STORYBOARD & MULTI-SPEAKER VOICEOVER (Free-Tier Gemini 4 + 3.8 TTS)
// =========================================================================
app.post('/api/film/storyboard', async (req, res) => {
  try {
    const body = req.body as {
      story?: string;
      style?: string;
      language?: string;
      aspectRatio?: string;
      editInstruction?: string;
      existingProject?: unknown;
    };

    const story = (body.story || '').trim();
    const editInstruction = (body.editInstruction || '').trim();

    if (!story && !editInstruction) {
      res.status(400).json({ error: 'Kripya animated film ke liye koi kahani (story) likhein.' });
      return;
    }
    if (containsBlockedContent(`${story} ${editInstruction}`)) {
      res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE });
      return;
    }

    const style = (body.style || 'pixar_3d').trim();
    const language = (body.language || 'hinglish').trim();
    const ai = getAiClient();

    const langRule =
      language === 'hindi'
        ? 'Write all titles, narration, and dialogues in natural, expressive Hindi (Devanagari script).'
        : language === 'urdu'
          ? 'Write all titles, narration, and dialogues in warm, simple Hindi-Urdu conversational prose.'
          : language === 'english'
            ? 'Write all titles, narration, and dialogues in vivid, cinematic English.'
            : 'Write all titles, narration, and dialogues in natural, expressive Hinglish (Roman Hindi + English mix).';

    const editSection = editInstruction
      ? `\n\nUSER EDIT INSTRUCTION:\n"${editInstruction}"\nExisting Film JSON to modify while keeping character continuity:\n${JSON.stringify(body.existingProject || {}).slice(0, 7000)}`
      : '';

    const prompt = `You are an award-winning Animated Film Director.
Convert this story into a cinematic 5 to 6 scene animated film screenplay & character rig plan for our 2.5D/3D Canvas Animation Engine.
Visual Film Style: ${style}
${langRule}

STORY:
"${story}"${editSection}

STRICT RULES:
1. Create 2 to 4 memorable characters using ONLY these exact archetype enum values:
   "hero_boy", "hero_girl", "prince", "princess", "warrior", "wizard", "king", "farmer", "robot", "lion", "rabbit", "dragon", "bird"
2. Pick character props ONLY from:
   "none", "sword", "staff", "crown", "book", "lantern", "shield", "glasses", "wings"
3. Pick voiceRole ONLY from: "male", "female", "child", "deep"
4. Use rich hex colors (#RRGGBB) for primaryColor, accentColor, and skinOrFurColor.
5. Create 5 to 6 cohesive scenes telling the complete beginning -> middle -> climax -> happy ending.
6. Each scene must use ONLY these enum values:
   - environment: "forest", "palace", "village", "desert", "mountains", "night_stars", "space", "ocean", "fort", "classroom"
   - lighting: "golden_hour", "daylight", "sunset", "moonlight", "aurora", "storm"
   - camera: "wide_establishing", "zoom_in", "zoom_out", "pan_left", "pan_right", "dolly_hero", "action_shake"
   - particles: "fireflies", "sparkles", "petals", "snow", "rain", "stars", "dust", "none"
   - actors[].action: "idle", "walk", "run", "talk", "hero_pose", "jump", "fly", "fight", "dance", "sad"
   - actors[].emotion: "happy", "determined", "surprised", "angry", "sad", "wise"
   - actors[].facing: "left" or "right"
   - actors[].xPct: 18 to 82 (spread characters apart so they never overlap!), scale: 0.85 to 1.15
7. Keep narration 1–2 punchy cinematic sentences and dialogueText crisp (1 short spoken line per scene) with dialogueSpeakerId matching one character's id.
8. musicMood must be one of: "adventure", "heroic", "emotional", "magical", "calm".
9. Never include the word "Namaste".`;

    const response = await withAiTimeout(
      getFastAiClient().models.generateContent({
        model: FAST_MODEL,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          safetySettings: SAFETY_SETTINGS,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            subtitle: { type: Type.STRING },
            moralOrTagline: { type: Type.STRING },
            musicMood: { type: Type.STRING },
            characters: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  name: { type: Type.STRING },
                  role: { type: Type.STRING },
                  archetype: { type: Type.STRING },
                  primaryColor: { type: Type.STRING },
                  accentColor: { type: Type.STRING },
                  skinOrFurColor: { type: Type.STRING },
                  prop: { type: Type.STRING },
                  voiceRole: { type: Type.STRING },
                },
                required: [
                  'id',
                  'name',
                  'role',
                  'archetype',
                  'primaryColor',
                  'accentColor',
                  'skinOrFurColor',
                  'prop',
                  'voiceRole',
                ],
              },
            },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  title: { type: Type.STRING },
                  environment: { type: Type.STRING },
                  lighting: { type: Type.STRING },
                  camera: { type: Type.STRING },
                  particles: { type: Type.STRING },
                  durationSec: { type: Type.NUMBER },
                  narration: { type: Type.STRING },
                  dialogueSpeakerId: { type: Type.STRING },
                  dialogueText: { type: Type.STRING },
                  actors: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        characterId: { type: Type.STRING },
                        xPct: { type: Type.NUMBER },
                        scale: { type: Type.NUMBER },
                        facing: { type: Type.STRING },
                        action: { type: Type.STRING },
                        emotion: { type: Type.STRING },
                      },
                      required: ['characterId', 'xPct', 'scale', 'facing', 'action', 'emotion'],
                    },
                  },
                },
                required: [
                  'id',
                  'title',
                  'environment',
                  'lighting',
                  'camera',
                  'particles',
                  'durationSec',
                  'narration',
                  'actors',
                ],
              },
            },
          },
          required: ['title', 'subtitle', 'moralOrTagline', 'musicMood', 'characters', 'scenes'],
          },
        },
      }),
      15000
    );

    const rawText = (response.text || '').trim();
    const storyboard = JSON.parse(rawText) as {
      title?: string;
      subtitle?: string;
      moralOrTagline?: string;
      musicMood?: string;
      characters?: Array<Record<string, unknown>>;
      scenes?: Array<Record<string, unknown>>;
    };

    if (!storyboard.scenes || storyboard.scenes.length === 0 || !storyboard.characters?.length) {
      res.status(502).json({ error: 'Storyboard sahi se ban nahi paya. Dobara koshish karein.' });
      return;
    }

    res.json({ storyboard });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/film/voiceover', async (req, res) => {
  try {
    const body = req.body as {
      narration?: string;
      dialogueText?: string;
      speakerName?: string;
      speakerVoiceRole?: 'male' | 'female' | 'child' | 'deep';
      language?: string;
    };

    const narration = (body.narration || '').trim().replace(/\bnamaste\b/gi, 'Hello');
    const dialogueText = (body.dialogueText || '').trim().replace(/^["']|["']$/g, '').replace(/\bnamaste\b/gi, 'Hello');

    if (!narration && !dialogueText) {
      res.status(400).json({ error: 'Voiceover ke liye narration ya dialogue text zaroori hai.' });
      return;
    }
    if (containsBlockedContent(`${narration} ${dialogueText}`)) {
      res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE });
      return;
    }

    const ttsAi = getTtsAiClient();
    const role = body.speakerVoiceRole || 'male';
    const charVoice =
      role === 'female' ? 'Kore' : role === 'child' ? 'Puck' : role === 'deep' ? 'Fenrir' : 'Charon';

    let audioBase64 = '';
    let mimeType = 'audio/wav';

    if (narration && dialogueText) {
      try {
        const ttsRes = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Narrator: ${narration.slice(0, 320)}`,
                  speechMetadata: {
                    speaker: 'Narrator',
                    style: 'Warm cinematic animated film storyteller',
                  },
                } as unknown as { text: string },
                {
                  text: `Character: ${dialogueText.slice(0, 260)}`,
                  speechMetadata: {
                    speaker: 'Character',
                    style: `Expressive animated character (${body.speakerName || 'Hero'}, ${role})`,
                  },
                } as unknown as { text: string },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: 'Narrator',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } },
                  },
                  {
                    speaker: 'Character',
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: charVoice } },
                  },
                ],
              },
            },
          },
        });
        const audioPart = ttsRes.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
        if (audioPart?.inlineData?.data) {
          audioBase64 = audioPart.inlineData.data;
          mimeType = audioPart.inlineData.mimeType || 'audio/wav';
        }
      } catch {
        // Fallback to single-speaker below
      }
    }

    if (!audioBase64) {
      const combinedScript = [narration, dialogueText].filter(Boolean).join(' ... ').slice(0, 500);
      const ttsAttempts: Array<'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts'> = [
        'gemini-3.8-flash-tts',
        'gemini-3.8-flash-lite-tts',
      ];
      for (const ttsModel of ttsAttempts) {
        try {
          const ttsRes = await ttsAi.models.generateContent({
            model: ttsModel,
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: combinedScript,
                    speechMetadata: {
                      style: 'Warm expressive animated movie narrator and character',
                    },
                  } as unknown as { text: string },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: charVoice } },
              },
            },
          });
          const audioPart = ttsRes.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
          if (audioPart?.inlineData?.data) {
            audioBase64 = audioPart.inlineData.data;
            mimeType = audioPart.inlineData.mimeType || 'audio/wav';
            break;
          }
        } catch {
          // Try lite TTS fallback
        }
      }
    }

    if (!audioBase64) {
      res.status(502).json({ error: 'Voiceover generate nahi ho paya.' });
      return;
    }

    res.json({ audioBase64, mimeType });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// =========================================================================
// PRO VIDEO EDITOR AI COPILOT & VOICEOVER GENERATOR (Free-Tier Gemini 4 + 3.8 TTS)
// =========================================================================
app.post('/api/video-editor/ai-assist', async (req, res) => {
  try {
    const body = req.body as {
      instruction?: string;
      projectSummary?: {
        title?: string;
        aspectRatio?: string;
        clipsCount?: number;
        totalDurationSec?: number;
        selectedClipName?: string;
      };
      playheadSec?: number;
    };

    const instruction = (body.instruction || '').trim();
    if (!instruction) {
      res.status(400).json({ error: 'Kripya video editing instruction likhein.' });
      return;
    }
    if (containsBlockedContent(instruction)) {
      res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE });
      return;
    }

    const ai = getAiClient();
    const playhead = Number(body.playheadSec) || 0;
    const totalDur = Math.max(4, Number(body.projectSummary?.totalDurationSec) || 12);

    const prompt = `You are a Senior Video Editor Copilot (like Premiere Pro / DaVinci Resolve / CapCut AI).
User Instruction: "${instruction}"
Project Context: Title="${body.projectSummary?.title || 'Project'}", AspectRatio=${body.projectSummary?.aspectRatio || '16:9'}, Clips=${body.projectSummary?.clipsCount ?? 1}, TotalDuration=${totalDur.toFixed(1)}s, Playhead=${playhead.toFixed(1)}s, SelectedClip="${body.projectSummary?.selectedClipName || 'Main Clip'}".

Translate the user's request into concrete timeline/clip edit actions using ONLY these allowed enum values:
- aspectRatio (optional): "16:9", "9:16", "1:1", "4:5", "21:9"
- colorPresetId (optional): "original", "teal_orange", "golden_hour", "blockbuster", "moody_dark", "vibrant_pop", "vintage_90s", "pastel_soft", "cyberpunk", "bw_contrast", "warm_vlog", "crisp_hdr"
- effect (optional): "none", "cinema_bars", "glitch_rgb", "vhs_retro", "film_grain", "mirror_split", "beat_zoom", "vignette_pulse", "sparkles", "snow", "rain", "confetti"
- transitionIn (optional): "none", "fade", "fade_black", "slide_left", "slide_right", "slide_up", "wipe_left", "zoom_in", "flash_white", "spin_blur"
- motionPreset (optional): "none", "ken_burns_in", "ken_burns_out", "pan_left", "pan_right", "slide_up_in", "pop_bounce"
- speed (optional number 0.25 to 4.0)
- reverse (optional boolean)
- chromaKeyEnabled (optional boolean)
- brightness/contrast/saturation (optional numbers 50-180, leave null if not explicitly changing)
- splitAtPlayhead (optional boolean)
- textOverlays (optional array of titles/captions/lower thirds):
  each item: { text, template: "custom"|"lower_third"|"cinematic_title"|"news_ticker"|"subscribe_badge"|"subtitle", startSec, durationSec, animation: "none"|"fade_up"|"pop_in"|"slide_left"|"typewriter"|"neon_glow"|"bounce" }
- summary: concise Hinglish summary explaining what edits were applied (never say "Namaste").`;

    const response = await withAiTimeout(
      getFastAiClient().models.generateContent({
        model: FAST_MODEL,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          safetySettings: SAFETY_SETTINGS,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            aspectRatio: { type: Type.STRING },
            colorPresetId: { type: Type.STRING },
            effect: { type: Type.STRING },
            transitionIn: { type: Type.STRING },
            motionPreset: { type: Type.STRING },
            speed: { type: Type.NUMBER },
            reverse: { type: Type.BOOLEAN },
            chromaKeyEnabled: { type: Type.BOOLEAN },
            brightness: { type: Type.NUMBER },
            contrast: { type: Type.NUMBER },
            saturation: { type: Type.NUMBER },
            splitAtPlayhead: { type: Type.BOOLEAN },
            textOverlays: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING },
                  template: { type: Type.STRING },
                  startSec: { type: Type.NUMBER },
                  durationSec: { type: Type.NUMBER },
                  animation: { type: Type.STRING },
                },
                required: ['text', 'template', 'startSec', 'durationSec', 'animation'],
              },
            },
          },
          required: ['summary'],
          },
        },
      }),
      10000
    );

    const patch = JSON.parse((response.text || '{}').trim());
    res.json({ patch });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/video-editor/tts', async (req, res) => {
  try {
    const body = req.body as {
      script?: string;
      voiceStyle?: 'male' | 'female' | 'dramatic' | 'calm';
    };
    const script = (body.script || '').trim().replace(/\bnamaste\b/gi, 'Hello');
    if (!script) {
      res.status(400).json({ error: 'Voiceover script khali hai.' });
      return;
    }
    if (containsBlockedContent(script)) {
      res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE });
      return;
    }

    const ttsAi = getTtsAiClient();
    const voiceName =
      body.voiceStyle === 'female'
        ? 'Kore'
        : body.voiceStyle === 'dramatic'
          ? 'Fenrir'
          : body.voiceStyle === 'calm'
            ? 'Aoede'
            : 'Charon';

    const ttsAttempts: Array<'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts'> = [
      'gemini-3.8-flash-lite-tts',
      'gemini-3.8-flash-tts',
    ];

    let audioBase64 = '';
    let mimeType = 'audio/wav';
    for (const ttsModel of ttsAttempts) {
      try {
        const ttsRes = await ttsAi.models.generateContent({
          model: ttsModel,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: script.slice(0, 800),
                  speechMetadata: {
                    style: `Clear video narration voice (${body.voiceStyle || 'male'})`,
                  },
                } as unknown as { text: string },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName } },
            },
          },
        });
        const audioPart = ttsRes.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
        if (audioPart?.inlineData?.data) {
          audioBase64 = audioPart.inlineData.data;
          mimeType = audioPart.inlineData.mimeType || 'audio/wav';
          break;
        }
      } catch {
        // fallback to next TTS model
      }
    }

    if (!audioBase64) {
      res.status(502).json({ error: 'AI voiceover generate nahi ho paya.' });
      return;
    }
    res.json({ audioBase64, mimeType });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// =========================================================================
// SLIDESHOW & PPT STUDIO (Fast Streaming Deck Generator & Editor)
// =========================================================================
const PPT_SLIDE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    layout: {
      type: 'string',
      enum: [
        'title',
        'bullets',
        'two_column',
        'comparison',
        'stats',
        'timeline',
        'table',
        'quote',
        'image_split',
        'conclusion',
      ],
    },
    kicker: { type: 'string' },
    title: { type: 'string' },
    subtitle: { type: 'string' },
    bullets: { type: 'array', items: { type: 'string' } },
    leftTitle: { type: 'string' },
    leftBullets: { type: 'array', items: { type: 'string' } },
    rightTitle: { type: 'string' },
    rightBullets: { type: 'array', items: { type: 'string' } },
    stats: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          value: { type: 'string' },
          label: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['value', 'label'],
      },
    },
    steps: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          step: { type: 'string' },
          title: { type: 'string' },
          detail: { type: 'string' },
        },
        required: ['step', 'title', 'detail'],
      },
    },
    tableHeaders: { type: 'array', items: { type: 'string' } },
    tableRows: {
      type: 'array',
      items: { type: 'array', items: { type: 'string' } },
    },
    quoteText: { type: 'string' },
    quoteAuthor: { type: 'string' },
    visualCaption: { type: 'string' },
    visualIcon: {
      type: 'string',
      enum: [
        'presentation',
        'sparkles',
        'globe',
        'cpu',
        'book',
        'target',
        'trending',
        'shield',
        'users',
        'leaf',
        'lightbulb',
        'award',
        'moon',
        'layers',
      ],
    },
    speakerNotes: { type: 'string' },
  },
  required: ['layout', 'title'],
};

const PPT_DECK_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    subtitle: { type: 'string' },
    themeId: {
      type: 'string',
      enum: [
        'indigo_executive',
        'midnight_obsidian',
        'emerald_islamic',
        'editorial_ivory',
        'ocean_cobalt',
        'terracotta_warm',
        'slate_minimal',
        'royal_plum',
      ],
    },
    language: { type: 'string', enum: ['hinglish', 'hindi', 'english', 'urdu', 'arabic'] },
    tone: { type: 'string', enum: ['professional', 'academic', 'creative', 'pitch', 'islamic_formal', 'simple_kids'] },
    aspectRatio: { type: 'string', enum: ['16:9', '4:3'] },
    footerText: { type: 'string' },
    summary: { type: 'string' },
    slides: {
      type: 'array',
      items: PPT_SLIDE_JSON_SCHEMA,
    },
  },
  required: ['title', 'themeId', 'slides'],
};

const PPT_SINGLE_SLIDE_EDIT_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    slide: PPT_SLIDE_JSON_SCHEMA,
  },
  required: ['summary', 'slide'],
};

interface CachedPptEntry {
  deck: Record<string, unknown>;
  summary: string;
  createdAt: number;
}
const PPT_GEN_CACHE = new Map<string, CachedPptEntry>();
const PPT_GEN_CACHE_MAX = 30;
const PPT_GEN_CACHE_TTL_MS = 15 * 60 * 1000;

function getPptCacheKey(parts: Record<string, unknown>): string {
  return crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

function readPptCache(key: string): CachedPptEntry | null {
  const hit = PPT_GEN_CACHE.get(key);
  if (!hit) return null;
  if (Date.now() - hit.createdAt > PPT_GEN_CACHE_TTL_MS) {
    PPT_GEN_CACHE.delete(key);
    return null;
  }
  // Refresh LRU order
  PPT_GEN_CACHE.delete(key);
  PPT_GEN_CACHE.set(key, hit);
  return hit;
}

function writePptCache(key: string, deck: Record<string, unknown>, summary: string): void {
  if (PPT_GEN_CACHE.size >= PPT_GEN_CACHE_MAX) {
    const oldest = PPT_GEN_CACHE.keys().next().value;
    if (oldest) PPT_GEN_CACHE.delete(oldest);
  }
  PPT_GEN_CACHE.set(key, { deck, summary, createdAt: Date.now() });
}

function stripEmptySlideFields(slide: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(slide)) {
    if (k === 'imageDataUrl') continue;
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out;
}

let cachedPptAiClient: GoogleGenAI | null = null;
function getPptAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  if (!cachedPptAiClient) {
    cachedPptAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 14000,
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedPptAiClient;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}

function withPptTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  const safeMs = Math.max(150, ms);
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('PPT_TIMEOUT')), safeMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function parsePptGenerateRequest(rawBody: unknown):
  | {
      error: string;
    }
  | {
      instruction: string;
      slideCount: number;
      language: string;
      audience: string;
      tone: string;
      themeId: string;
      autoTheme: boolean;
      author: string;
      includeSpeakerNotes: boolean;
      quality: 'fast' | 'pro';
      sourceNotes: string;
    } {
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const instruction = typeof body.instruction === 'string' ? body.instruction.trim() : '';
  if (!instruction) {
    return { error: 'Kripya PPT banane ke liye topic aur instruction likhein.' };
  }
  if (containsBlockedContent(instruction)) {
    return { error: BLOCKED_CONTENT_MESSAGE };
  }
  const sourceNotes = typeof body.sourceNotes === 'string' ? body.sourceNotes.trim().slice(0, 12000) : '';
  if (sourceNotes && containsBlockedContent(sourceNotes)) {
    return { error: BLOCKED_CONTENT_MESSAGE };
  }
  const rawTheme = typeof body.themeId === 'string' ? body.themeId.trim() : 'auto';
  const autoTheme = body.autoTheme === true || rawTheme === 'auto' || !rawTheme;
  return {
    instruction,
    slideCount: Math.max(3, Math.min(20, Math.round(Number(body.slideCount) || 8))),
    language: typeof body.language === 'string' && body.language.trim() ? body.language.trim() : 'hinglish',
    audience: typeof body.audience === 'string' && body.audience.trim() ? body.audience.trim().slice(0, 100) : 'General Audience',
    tone: typeof body.tone === 'string' && body.tone.trim() ? body.tone.trim() : 'professional',
    themeId: autoTheme ? 'indigo_executive' : rawTheme,
    autoTheme,
    author: typeof body.author === 'string' && body.author.trim() ? body.author.trim().slice(0, 80) : 'Presenter',
    includeSpeakerNotes: body.includeSpeakerNotes !== false,
    quality: body.quality === 'pro' ? 'pro' : 'fast',
    sourceNotes,
  };
}

function buildPptGeneratePrompt(opts: {
  instruction: string;
  slideCount: number;
  language: string;
  audience: string;
  tone: string;
  themeId: string;
  autoTheme: boolean;
  author: string;
  includeSpeakerNotes: boolean;
  quality: 'fast' | 'pro';
  sourceNotes: string;
}): { systemInstruction: string; userInput: string } {
  const varietyRule =
    opts.slideCount >= 6
      ? 'For middle slides, include at least 1 "stats" (real punchy numbers/%), 1 "comparison" or "table", 1 "timeline" or "two_column", and 1 "image_split" or "quote". Never repeat the same layout twice in a row.'
      : 'Use a different layout for every slide (mix bullets, stats, comparison/two_column, or timeline).';

  const themeRule = opts.autoTheme
    ? 'Pick the single BEST matching themeId for the topic: space/AI/gaming/night -> midnight_obsidian; Islam/nature/eco/health/biology -> emerald_islamic; history/books/education/exam -> editorial_ivory; tech/science/water/cloud -> ocean_cobalt; culture/food/India/architecture -> terracotta_warm; art/music/luxury/pitch -> royal_plum; corporate/finance -> indigo_executive; clean minimal -> slate_minimal.'
    : `Use themeId "${opts.themeId}" unless the user's instruction explicitly requests another color/theme.`;

  const notesRule = opts.includeSpeakerNotes
    ? opts.quality === 'pro'
      ? 'Include concise, natural 2-sentence speakerNotes for each slide.'
      : 'Include crisp 1-sentence speakerNotes for each slide.'
    : 'Omit speakerNotes completely.';

  const systemInstruction = `You are a Principal Keynote & Executive Presentation Designer (Apple Keynote / McKinsey caliber).
Create an impressive, accurate, visually crisp ${opts.slideCount}-slide deck following EVERY instruction from the user.

Core Quality Rules:
1. Slide Count: EXACTLY ${opts.slideCount} slides (unless user explicitly requests a different number between 3 and 20).
2. Language: Write ALL content strictly in "${opts.language}" (hinglish = natural Hindi in strictly Roman A-Z script only, zero Devanagari letters; hindi = Devanagari; english = crisp English; urdu = Urdu script; arabic = Fusha Arabic).
3. Structure & Bookends:
   - Slide 1 MUST be layout "title" with a strong headline, sharp subtitle, short 2-4 word kicker, and matching "visualIcon".
   - Final slide MUST be layout "conclusion" with 3-4 memorable takeaway bullets, a warm closing subtitle, and matching "visualIcon".
   - ${varietyRule}
4. Executive Writing:
   - Insight-driven titles (<= 9 words) — avoid lazy titles like "Introduction" or "Overview".
   - Every bullet (in bullets, leftBullets, rightBullets, image_split, conclusion) MUST use "Bold Label: crisp insight" format (3-4 bullets per list, <= 14 words each, packed with real facts/examples — zero generic filler).
   - For "stats", use punchy values like "99.8%", "4.6B yrs", "8 Planets", "$12B" + short label + micro note (3-4 items).
   - For "timeline", 4 steps with step ("01".."04"), 2-4 word title, concise detail.
   - For "table", 3-4 headers and 3-4 rich factual rows.
   - For "quote", memorable real quote or sharp guiding principle + author.
   - For "image_split", 3-4 bold-lead bullets + vivid visualCaption + matching visualIcon.
   - Add a short 2-4 word kicker (e.g. "01 · CORE CONCEPT") on every content slide.
5. ${themeRule}
6. ${notesRule}
7. SPEED: Emit top-level fields (title, subtitle, themeId, language, footerText, summary) FIRST, then "slides". OMIT unused optional fields on every slide (do NOT output empty arrays [] or empty strings "").
8. Never use the word "Namaste" (use "Hello" or "Assalamu Alaikum" for Islamic topics).
9. Return strictly valid JSON matching the schema.`;

  const userInput = [
    `Topic & Command: ${opts.instruction}`,
    `Slides: ${opts.slideCount} | Language: ${opts.language} | Audience: ${opts.audience} | Tone: ${opts.tone} | Presenter: ${opts.author}`,
    opts.sourceNotes ? `\nUser Source Notes:\n${opts.sourceNotes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { systemInstruction, userInput };
}

class IncrementalSlideExtractor {
  private buffer = '';
  private pos = 0;
  private state: 'seek_slides' | 'in_array' | 'done' = 'seek_slides';
  private metaEmitted = false;
  private depth = 0;
  private inString = false;
  private escaped = false;
  private objStart = -1;
  private slideIndex = 0;
  private lastMeta: Record<string, string> = {};
  private collectedSlides: Record<string, unknown>[] = [];

  push(chunk: string): {
    meta?: Record<string, string>;
    slides: Array<{ index: number; slide: Record<string, unknown> }>;
  } {
    this.buffer += chunk;
    const slides: Array<{ index: number; slide: Record<string, unknown> }> = [];
    let meta: Record<string, string> | undefined;

    if (this.state === 'seek_slides') {
      const m = /"slides"\s*:\s*\[/.exec(this.buffer);
      if (m) {
        if (!this.metaEmitted) {
          this.metaEmitted = true;
          const prefix = this.buffer.slice(0, m.index);
          const extracted: Record<string, string> = {};
          for (const field of ['title', 'subtitle', 'themeId', 'language', 'footerText']) {
            const fm = new RegExp(`"${field}"\\s*:\\s*"((?:\\\\.|[^"\\\\])*)"`).exec(prefix);
            if (fm) {
              try {
                extracted[field] = JSON.parse(`"${fm[1]}"`) as string;
              } catch {
                // ignore malformed partial string
              }
            }
          }
          if (Object.keys(extracted).length > 0) {
            this.lastMeta = extracted;
            meta = extracted;
          }
        }
        this.pos = m.index + m[0].length;
        this.state = 'in_array';
      }
    }

    if (this.state === 'in_array') {
      while (this.pos < this.buffer.length) {
        const ch = this.buffer[this.pos];
        if (this.inString) {
          if (this.escaped) {
            this.escaped = false;
          } else if (ch === '\\') {
            this.escaped = true;
          } else if (ch === '"') {
            this.inString = false;
          }
        } else {
          if (ch === '"') {
            this.inString = true;
          } else if (ch === '{') {
            if (this.depth === 0) this.objStart = this.pos;
            this.depth += 1;
          } else if (ch === '}') {
            this.depth -= 1;
            if (this.depth === 0 && this.objStart >= 0) {
              const rawObj = this.buffer.slice(this.objStart, this.pos + 1);
              this.objStart = -1;
              try {
                const parsed = JSON.parse(rawObj) as Record<string, unknown>;
                if (parsed && typeof parsed === 'object') {
                  this.collectedSlides.push(parsed);
                  slides.push({ index: this.slideIndex, slide: parsed });
                  this.slideIndex += 1;
                }
              } catch {
                // final full JSON.parse will recover if needed
              }
            }
          } else if (ch === ']' && this.depth === 0) {
            this.state = 'done';
            break;
          }
        }
        this.pos += 1;
      }
    }

    return { meta, slides };
  }

  getFullText(): string {
    return this.buffer.trim();
  }

  getMeta(): Record<string, string> {
    return this.lastMeta;
  }

  getCollectedSlides(): Record<string, unknown>[] {
    return this.collectedSlides;
  }
}

app.post('/api/ppt/generate-stream', async (req, res) => {
  const parsedReq = parsePptGenerateRequest(req.body);
  if ('error' in parsedReq) {
    res.status(400).json({ error: parsedReq.error });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-store, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  const sendEvent = (event: string, data: unknown) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const startedAt = Date.now();
  const cacheKey = getPptCacheKey({
    instruction: parsedReq.instruction.toLowerCase(),
    slideCount: parsedReq.slideCount,
    language: parsedReq.language,
    audience: parsedReq.audience.toLowerCase(),
    tone: parsedReq.tone,
    themeId: parsedReq.autoTheme ? 'auto' : parsedReq.themeId,
    includeSpeakerNotes: parsedReq.includeSpeakerNotes,
    quality: parsedReq.quality,
    sourceHash: parsedReq.sourceNotes
      ? crypto.createHash('sha1').update(parsedReq.sourceNotes).digest('hex')
      : '',
  });

  const cached = readPptCache(cacheKey);
  if (cached) {
    sendEvent('done', {
      deck: cached.deck,
      summary: cached.summary,
      elapsedMs: Math.max(1, Date.now() - startedAt),
      cached: true,
    });
    res.end();
    return;
  }

  const { systemInstruction, userInput } = buildPptGeneratePrompt(parsedReq);
  const maxOutputTokens = Math.min(8192, Math.max(2000, parsedReq.slideCount * 450));
  const attempts: Array<{
    model: string;
    thinking: 'minimal' | 'low';
    totalMs: number;
    stallMs: number;
    delayMs?: number;
  }> =
    parsedReq.quality === 'pro'
      ? [
          { model: PPT_FAST_MODEL, thinking: 'low', totalMs: 14000, stallMs: 8000 },
          { model: BALANCED_MODEL, thinking: 'minimal', totalMs: 13000, stallMs: 8000 },
          { model: PPT_FAST_MODEL, thinking: 'minimal', totalMs: 10000, stallMs: 5500, delayMs: 250 },
        ]
      : [
          { model: PPT_FAST_MODEL, thinking: 'minimal', totalMs: 9500, stallMs: 5000 },
          { model: PPT_FAST_MODEL, thinking: 'minimal', totalMs: 9500, stallMs: 5000, delayMs: 250 },
          { model: BALANCED_MODEL, thinking: 'minimal', totalMs: 12000, stallMs: 7500 },
          { model: MODEL_NAME, thinking: 'low', totalMs: 12000, stallMs: 9000 },
        ];

  const ai = getPptAiClient();
  let lastErr: unknown = null;
  let emittedSlidesInPrevAttempt = false;

  for (let i = 0; i < attempts.length; i += 1) {
    if (clientClosed) return;
    const attempt = attempts[i];
    if (attempt.delayMs) {
      await sleepMs(attempt.delayMs);
      if (clientClosed) return;
    }
    if (emittedSlidesInPrevAttempt) {
      sendEvent('reset', {});
      emittedSlidesInPrevAttempt = false;
    }

    const extractor = new IncrementalSlideExtractor();
    sendEvent('status', {
      message:
        i === 0
          ? parsedReq.quality === 'pro'
            ? 'Deep mode: slides design aur research ho rahi hai...'
            : 'Turbo mode: slides taiyar ho rahi hain...'
          : attempt.model === PPT_FAST_MODEL
            ? 'Fast engine se dobara connect ho rahe hain...'
            : 'Backup engine se slides bana rahe hain...',
    });

    const attemptDeadline = Date.now() + attempt.totalMs;
    let iter: AsyncIterator<unknown> | null = null;
    try {
      const stream = await withPptTimeout(
        ai.interactions.create({
          model: attempt.model,
          input: userInput,
          system_instruction: systemInstruction,
          store: false,
          stream: true,
          generation_config: {
            thinking_level: attempt.thinking,
            max_output_tokens: maxOutputTokens,
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PPT_DECK_JSON_SCHEMA,
          },
        }),
        Math.min(attempt.stallMs, Math.max(1000, attemptDeadline - Date.now()))
      );

      iter = (stream as AsyncIterable<unknown>)[Symbol.asyncIterator]();
      while (true) {
        if (clientClosed) return;
        const remaining = attemptDeadline - Date.now();
        if (remaining <= 0) throw new Error('PPT_TIMEOUT');
        const step = await withPptTimeout(iter.next(), Math.min(attempt.stallMs, remaining));
        if (step.done) break;
        const event = step.value as {
          event_type?: string;
          delta?: { type?: string; text?: string };
          error?: { message?: string; code?: string };
        };
        if (event.event_type === 'error') {
          const code = event.error?.code || 'service_unavailable';
          const msg = event.error?.message || 'Stream interrupted';
          throw new Error(`${code}: ${msg}`);
        }
        if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
          const { meta, slides } = extractor.push(event.delta.text);
          if (meta) sendEvent('meta', meta);
          for (const item of slides) {
            emittedSlidesInPrevAttempt = true;
            sendEvent('slide', item);
          }
        }
      }

      const fullText = stripJsonFences(extractor.getFullText());
      if (!fullText) throw new Error('Empty AI PPT stream response');
      const parsed = JSON.parse(fullText) as Record<string, unknown>;
      const summary =
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : `${parsedReq.slideCount} slides ki PPT taiyar hai!`;
      writePptCache(cacheKey, parsed, summary);
      sendEvent('done', {
        deck: parsed,
        summary,
        elapsedMs: Date.now() - startedAt,
        model: attempt.model,
      });
      res.end();
      return;
    } catch (err) {
      lastErr = err;
      // If the provider dropped right after emitting every requested slide cleanly, salvage them.
      const salvagedSlides = extractor.getCollectedSlides();
      if (salvagedSlides.length >= parsedReq.slideCount) {
        const meta = extractor.getMeta();
        const salvagedDeck: Record<string, unknown> = {
          title: meta.title || String(salvagedSlides[0]?.title || parsedReq.instruction.slice(0, 60)),
          subtitle: meta.subtitle || String(salvagedSlides[0]?.subtitle || ''),
          themeId: meta.themeId || parsedReq.themeId,
          language: parsedReq.language,
          tone: parsedReq.tone,
          aspectRatio: '16:9',
          footerText: meta.footerText || meta.title || '',
          slides: salvagedSlides,
        };
        const summary = `${salvagedSlides.length} slides ki PPT taiyar hai!`;
        writePptCache(cacheKey, salvagedDeck, summary);
        sendEvent('done', {
          deck: salvagedDeck,
          summary,
          elapsedMs: Date.now() - startedAt,
          model: attempt.model,
        });
        res.end();
        return;
      }
    } finally {
      if (iter && typeof iter.return === 'function') {
        iter.return().catch(() => {});
      }
    }
  }

  const formatted = formatApiError(lastErr);
  sendEvent('error', { error: formatted.message });
  res.end();
});

async function runPptJsonWithFallback(opts: {
  input: string;
  systemInstruction: string;
  schema: Record<string, unknown>;
  maxOutputTokens: number;
  preferDeep?: boolean;
}): Promise<{ text: string; model: string }> {
  const ai = getPptAiClient();
  const attempts: Array<{ model: string; thinking: 'minimal' | 'low'; timeoutMs: number; delayMs?: number }> =
    opts.preferDeep
      ? [
          { model: PPT_FAST_MODEL, thinking: 'low', timeoutMs: 14000 },
          { model: BALANCED_MODEL, thinking: 'minimal', timeoutMs: 12000 },
          { model: PPT_FAST_MODEL, thinking: 'minimal', timeoutMs: 10000, delayMs: 250 },
        ]
      : [
          { model: PPT_FAST_MODEL, thinking: 'minimal', timeoutMs: 9500 },
          { model: BALANCED_MODEL, thinking: 'minimal', timeoutMs: 11000 },
          { model: PPT_FAST_MODEL, thinking: 'minimal', timeoutMs: 9500, delayMs: 250 },
        ];

  let lastErr: unknown = null;
  for (const attempt of attempts) {
    if (attempt.delayMs) await sleepMs(attempt.delayMs);
    try {
      const interaction = await withPptTimeout(
        ai.interactions.create({
          model: attempt.model,
          input: opts.input,
          system_instruction: opts.systemInstruction,
          store: false,
          generation_config: {
            thinking_level: attempt.thinking,
            max_output_tokens: opts.maxOutputTokens,
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: opts.schema,
          },
        }),
        attempt.timeoutMs
      );
      const jsonText = stripJsonFences(interaction.output_text || '');
      if (!jsonText) throw new Error('Empty PPT response');
      return { text: jsonText, model: attempt.model };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('PPT_TIMEOUT');
}

app.post('/api/ppt/generate', async (req, res) => {
  try {
    const parsedReq = parsePptGenerateRequest(req.body);
    if ('error' in parsedReq) {
      res.status(400).json({ error: parsedReq.error });
      return;
    }

    const startedAt = Date.now();
    const cacheKey = getPptCacheKey({
      instruction: parsedReq.instruction.toLowerCase(),
      slideCount: parsedReq.slideCount,
      language: parsedReq.language,
      audience: parsedReq.audience.toLowerCase(),
      tone: parsedReq.tone,
      themeId: parsedReq.autoTheme ? 'auto' : parsedReq.themeId,
      includeSpeakerNotes: parsedReq.includeSpeakerNotes,
      quality: parsedReq.quality,
      sourceHash: parsedReq.sourceNotes
        ? crypto.createHash('sha1').update(parsedReq.sourceNotes).digest('hex')
        : '',
    });

    const cached = readPptCache(cacheKey);
    if (cached) {
      res.json({
        deck: cached.deck,
        summary: cached.summary,
        elapsedMs: Math.max(1, Date.now() - startedAt),
        cached: true,
      });
      return;
    }

    const { systemInstruction, userInput } = buildPptGeneratePrompt(parsedReq);
    const { text: jsonText, model } = await runPptJsonWithFallback({
      input: userInput,
      systemInstruction,
      schema: PPT_DECK_JSON_SCHEMA,
      maxOutputTokens: Math.min(8192, Math.max(2000, parsedReq.slideCount * 450)),
      preferDeep: parsedReq.quality === 'pro',
    });

    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const summary =
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : `${parsedReq.slideCount} slides ki PPT taiyar hai!`;
    writePptCache(cacheKey, parsed, summary);
    res.json({
      deck: parsed,
      summary,
      elapsedMs: Date.now() - startedAt,
      model,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/ppt/edit', async (req, res) => {
  try {
    const startedAt = Date.now();
    const body = req.body as {
      command?: string;
      deck?: Record<string, unknown>;
      activeSlideIndex?: number;
      scope?: 'auto' | 'slide' | 'deck';
    };

    const command = (body.command || '').trim();
    if (!command || !body.deck || typeof body.deck !== 'object') {
      res.status(400).json({ error: 'Edit command aur current presentation dono zaroori hain.' });
      return;
    }
    if (containsBlockedContent(command)) {
      res.status(400).json({ error: BLOCKED_CONTENT_MESSAGE });
      return;
    }

    const rawSlides = Array.isArray(body.deck.slides) ? (body.deck.slides as Record<string, unknown>[]) : [];
    const activeIdx = Math.max(0, Math.min(Math.max(0, rawSlides.length - 1), Math.round(Number(body.activeSlideIndex) || 0)));

    const lowerCmd = command.toLowerCase();
    const asksWholeDeck = /\b(all slides|sab slides|puri ppt|poori ppt|entire|whole deck|translate|anuvad|sabko|add slide|new slide|slide jodo|jod do|delete slide|remove slide|hatao|reorder|polish all|theme|dark|light|emerald)\b/i.test(
      lowerCmd
    );
    const asksSingleSlide =
      body.scope === 'slide' ||
      (body.scope !== 'deck' &&
        !asksWholeDeck &&
        rawSlides.length > 0 &&
        /\b(is slide|this slide|current slide|yeh slide|ye slide|ise|isko)\b/i.test(lowerCmd));

    if (asksSingleSlide && rawSlides[activeIdx]) {
      const targetSlide = stripEmptySlideFields(rawSlides[activeIdx]);
      const { text: jsonText } = await runPptJsonWithFallback({
        input: `Deck Title: ${String(body.deck.title || '')}\nLanguage: ${String(body.deck.language || 'hinglish')}\nSlide Number: ${activeIdx + 1} of ${rawSlides.length}\nCommand: "${command}"\n\nSlide JSON:\n${JSON.stringify(targetSlide)}`,
        systemInstruction: `You are a fast, sharp Keynote Slide Editor.
Update ONLY the given slide according to the command.
- Keep the exact same "id".
- Use "Bold Label: crisp insight" bullets (<= 14 words each), insight-driven titles, and populate matching fields if layout changes.
- For Hinglish, use strictly Roman A-Z script (no Devanagari).
- Omit empty optional fields. Never use "Namaste".
- Return strictly valid JSON with "summary" (short Hinglish) and updated "slide".`,
        schema: PPT_SINGLE_SLIDE_EDIT_SCHEMA,
        maxOutputTokens: 1200,
      });

      const parsed = JSON.parse(jsonText) as { slide?: Record<string, unknown>; summary?: string };
      if (!parsed.slide) throw new Error('Missing slide in response');

      const mergedSlides = rawSlides.map((s, i) =>
        i === activeIdx ? { ...parsed.slide, id: rawSlides[activeIdx].id || parsed.slide?.id } : s
      );
      res.json({
        deck: { ...body.deck, slides: mergedSlides },
        summary: parsed.summary || `Slide ${activeIdx + 1} turant update ho gayi!`,
        elapsedMs: Date.now() - startedAt,
      });
      return;
    }

    const compactDeck = {
      ...body.deck,
      slides: rawSlides.map((s) => stripEmptySlideFields(s)),
    };
    const isPolishOrTranslate = /\b(polish|upgrade|behtar|enhance|translate|rewrite|design|improve)\b/i.test(lowerCmd);

    const systemInstruction = `You are a Principal Presentation Editor.
Apply the user's editing instruction accurately to the JSON presentation deck.
Rules:
1. Preserve every existing slide's "id" unless deleted (so uploaded photos stay attached).
2. Only modify what the user requested; keep untouched slides faithful. For polish/upgrade/translate commands, elevate the whole deck with punchy insight-driven titles, "Bold Label: crisp insight" bullets (<= 14 words), stronger layout variety (stats/table/comparison/timeline), and a dark-ready conclusion.
3. Keep total slides between 1 and 24. Omit empty optional fields for speed.
4. For Hinglish, use strictly Roman A-Z script (no Devanagari). Never use "Namaste".
5. Return full updated deck JSON matching the schema with a short Hinglish "summary".`;

    const { text: jsonText } = await runPptJsonWithFallback({
      input: `Selected slide (1-based): Slide ${activeIdx + 1}\nUser Edit Command: "${command}"\n\nDeck JSON:\n${JSON.stringify(compactDeck).slice(0, 26000)}`,
      systemInstruction,
      schema: PPT_DECK_JSON_SCHEMA,
      maxOutputTokens: Math.min(8192, Math.max(2400, (rawSlides.length + 2) * 450)),
      preferDeep: isPolishOrTranslate,
    });

    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    res.json({
      deck: parsed,
      summary: typeof parsed.summary === 'string' ? parsed.summary : 'PPT aapke command ke mutabiq update ho gayi!',
      elapsedMs: Date.now() - startedAt,
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// =========================================================================
// PPT SHARE LINKS (Unlisted shareable presentations stored safely on disk)
// =========================================================================
const SHARED_PPT_DIR = path.resolve(__dirname, 'data', 'shared-ppts');
const SHARED_PPT_ID_RE = /^[A-Za-z0-9_-]{8,24}$/;
const SAFE_RASTER_DATA_URL_RE = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/;
const MAX_SHARED_PPT_BYTES = 1_500_000;
const MAX_SHARED_PPT_FILES = 100;
const shareRateMap = new Map<string, number[]>();

function isShareRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const recent = (shareRateMap.get(ip) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= 25) {
    shareRateMap.set(ip, recent);
    return true;
  }
  recent.push(now);
  shareRateMap.set(ip, recent);
  return false;
}

function sanitizeSharedPptPayload(rawDeck: unknown): Record<string, unknown> | null {
  if (!rawDeck || typeof rawDeck !== 'object' || Array.isArray(rawDeck)) return null;
  const d = rawDeck as Record<string, unknown>;
  if (!Array.isArray(d.slides) || d.slides.length === 0 || d.slides.length > 24) return null;

  const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const strArr = (v: unknown, maxItems = 8, maxLen = 240) =>
    Array.isArray(v) ? v.map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems) : [];

  const textChunks: string[] = [str(d.title, 180), str(d.subtitle, 280), str(d.author, 100)];

  const slides = d.slides.map((rawSlide, idx) => {
    const s = (rawSlide && typeof rawSlide === 'object' ? rawSlide : {}) as Record<string, unknown>;
    const title = str(s.title, 180) || `Slide ${idx + 1}`;
    const subtitle = str(s.subtitle, 280);
    const kicker = str(s.kicker, 80);
    const bullets = strArr(s.bullets, 7, 240);
    const leftTitle = str(s.leftTitle, 100);
    const leftBullets = strArr(s.leftBullets, 6, 200);
    const rightTitle = str(s.rightTitle, 100);
    const rightBullets = strArr(s.rightBullets, 6, 200);
    const quoteText = str(s.quoteText, 380);
    const quoteAuthor = str(s.quoteAuthor, 100);
    const visualCaption = str(s.visualCaption, 140);
    const speakerNotes = str(s.speakerNotes, 1200);

    const stats = Array.isArray(s.stats)
      ? s.stats
          .slice(0, 4)
          .map((st) => {
            const o = (st && typeof st === 'object' ? st : {}) as Record<string, unknown>;
            return { value: str(o.value, 28), label: str(o.label, 60), note: str(o.note, 90) };
          })
          .filter((st) => st.value || st.label)
      : [];

    const steps = Array.isArray(s.steps)
      ? s.steps
          .slice(0, 5)
          .map((st, si) => {
            const o = (st && typeof st === 'object' ? st : {}) as Record<string, unknown>;
            return {
              step: str(o.step, 12) || String(si + 1).padStart(2, '0'),
              title: str(o.title, 70),
              detail: str(o.detail, 150),
            };
          })
          .filter((st) => st.title || st.detail)
      : [];

    const tableHeaders = strArr(s.tableHeaders, 5, 60);
    const tableRows = Array.isArray(s.tableRows)
      ? s.tableRows
          .slice(0, 6)
          .map((r) => (Array.isArray(r) ? r.slice(0, 5).map((c) => str(c, 120)) : []))
          .filter((r) => r.some(Boolean))
      : [];

    const rawImg = typeof s.imageDataUrl === 'string' ? s.imageDataUrl : '';
    const imageDataUrl =
      rawImg.length <= 600_000 && SAFE_RASTER_DATA_URL_RE.test(rawImg) ? rawImg : undefined;

    textChunks.push(
      title,
      subtitle,
      kicker,
      ...bullets,
      leftTitle,
      ...leftBullets,
      rightTitle,
      ...rightBullets,
      quoteText,
      quoteAuthor,
      visualCaption,
      speakerNotes
    );

    return {
      id: str(s.id, 64) || `s-${idx + 1}`,
      layout: str(s.layout, 32) || (idx === 0 ? 'title' : 'bullets'),
      kicker,
      title,
      subtitle,
      bullets,
      leftTitle,
      leftBullets,
      rightTitle,
      rightBullets,
      stats,
      steps,
      tableHeaders,
      tableRows,
      quoteText,
      quoteAuthor,
      visualCaption,
      visualIcon: str(s.visualIcon, 32) || 'lightbulb',
      ...(imageDataUrl ? { imageDataUrl } : {}),
      speakerNotes,
    };
  });

  if (containsBlockedContent(textChunks.join(' '))) {
    return null;
  }

  return {
    id: str(d.id, 64) || `shared-${Date.now().toString(36)}`,
    title: str(d.title, 160) || slides[0].title,
    subtitle: str(d.subtitle, 240),
    author: str(d.author, 80) || 'Presenter',
    instruction: '',
    language: str(d.language, 24) || 'hinglish',
    audience: str(d.audience, 100) || 'General Audience',
    tone: str(d.tone, 32) || 'professional',
    themeId: str(d.themeId, 40) || 'indigo_executive',
    aspectRatio: d.aspectRatio === '4:3' ? '4:3' : '16:9',
    transition: str(d.transition, 16) || 'fade',
    showSlideNumbers: d.showSlideNumbers !== false,
    showFooter: d.showFooter !== false,
    footerText: str(d.footerText, 80),
    slides,
    updatedAt: new Date().toISOString(),
  };
}

function pruneSharedPptDirectory() {
  try {
    const entries = fs
      .readdirSync(SHARED_PPT_DIR)
      .filter((name) => name.endsWith('.json'))
      .map((name) => {
        const full = path.resolve(SHARED_PPT_DIR, name);
        return { full, mtime: fs.statSync(full).mtimeMs };
      })
      .sort((a, b) => a.mtime - b.mtime);

    while (entries.length >= MAX_SHARED_PPT_FILES) {
      const oldest = entries.shift();
      if (oldest && oldest.full.startsWith(SHARED_PPT_DIR + path.sep)) {
        fs.unlinkSync(oldest.full);
      }
    }
  } catch {
    // ignore pruning errors
  }
}

app.post('/api/ppt/share', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isShareRateLimited(clientIp)) {
      res.status(429).json({ error: 'Thodi der baad dobara share link banayein (rate limit).' });
      return;
    }

    const body = req.body as { deck?: unknown };
    const sanitized = sanitizeSharedPptPayload(body?.deck);
    if (!sanitized) {
      res.status(400).json({ error: 'Valid presentation data zaroori hai (1–24 slides).' });
      return;
    }

    const serialized = JSON.stringify(sanitized);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_SHARED_PPT_BYTES) {
      res.status(413).json({
        error: 'Presentation photos ke saath kaafi badi hai (max 1.5 MB). Kuch photos chhoti karein ya .PPTX/.HTML share karein.',
      });
      return;
    }

    fs.mkdirSync(SHARED_PPT_DIR, { recursive: true });
    pruneSharedPptDirectory();

    const shareId = crypto.randomBytes(9).toString('base64url');
    const targetPath = path.resolve(SHARED_PPT_DIR, `${shareId}.json`);
    if (!targetPath.startsWith(SHARED_PPT_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid share identifier.' });
      return;
    }

    fs.writeFileSync(targetPath, serialized, { encoding: 'utf8', mode: 0o600 });
    res.json({
      shareId,
      slideCount: Array.isArray(sanitized.slides) ? sanitized.slides.length : 0,
    });
  } catch {
    res.status(500).json({ error: 'Share link save karne mein dikkat aayi. Dobara koshish karein.' });
  }
});

app.get('/api/ppt/share/:id', (req, res) => {
  try {
    const shareId = String(req.params.id || '').trim();
    if (!SHARED_PPT_ID_RE.test(shareId)) {
      res.status(400).json({ error: 'Invalid PPT share link.' });
      return;
    }

    const targetPath = path.resolve(SHARED_PPT_DIR, `${shareId}.json`);
    if (!targetPath.startsWith(SHARED_PPT_DIR + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Yeh shared presentation ab available nahi hai ya link galat hai.' });
      return;
    }

    const raw = fs.readFileSync(targetPath, 'utf8');
    const deck = JSON.parse(raw) as Record<string, unknown>;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ deck });
  } catch {
    res.status(500).json({ error: 'Shared presentation load nahi ho saki.' });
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

// Fast lightweight server health check for cold-boot / wakeup detection
app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.json({
    ok: true,
    mode: process.env.NODE_ENV || 'development',
    ts: Date.now(),
  });
});

// Complete same-origin app shell & module URL manifest so desktop/mobile PWAs
// cache every file locally and boot instantly after full PC shutdown
function collectLocalWebFiles(baseDir: string, urlPrefix: string, allowedExts: Set<string>, out: string[]) {
  if (!fs.existsSync(baseDir)) return;
  const entries = fs.readdirSync(baseDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(baseDir, entry.name);
    const relUrl = `${urlPrefix}/${entry.name}`.replace(/\/+/g, '/');
    if (entry.isDirectory()) {
      collectLocalWebFiles(fullPath, relUrl, allowedExts, out);
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if (allowedExts.has(ext) && ext !== '.pdf') {
        out.push(relUrl);
      }
    }
  }
}

app.get('/api/offline-manifest', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const urls = new Set<string>([
    '/',
    '/index.html',
    '/manifest.webmanifest',
    '/smart-zone-icon.png',
    '/pwa-192x192.png',
    '/pwa-512x512.png',
    '/pwa-maskable-512x512.png',
    '/apple-touch-icon.png',
    '/favicon.ico',
    '/assets/aistudio/image_1ebb357b.png',
  ]);

  if (process.env.NODE_ENV !== 'production') {
    urls.add('/@vite/client');
    urls.add('/@react-refresh');
    const srcFiles: string[] = [];
    collectLocalWebFiles(
      path.resolve(__dirname, 'src'),
      '/src',
      new Set(['.ts', '.tsx', '.js', '.jsx', '.css', '.png', '.svg', '.jpg', '.webp']),
      srcFiles
    );
    for (const u of srcFiles) urls.add(u);
  } else {
    const distFiles: string[] = [];
    collectLocalWebFiles(
      path.resolve(__dirname, 'dist'),
      '/',
      new Set(['.html', '.js', '.css', '.png', '.svg', '.ico', '.webmanifest', '.woff2']),
      distFiles
    );
    for (const u of distFiles) {
      if (!u.endsWith('/sw.js') && !u.endsWith('/sz-sw-offline.js') && !u.endsWith('/version.json')) {
        urls.add(u);
      }
    }
  }

  res.json({ urls: Array.from(urls) });
});

let cachedBuildInfo: { info: AppBuildInfo; checkedAt: number } | null = null;
function getCurrentAppBuildInfo(): AppBuildInfo {
  const now = Date.now();
  if (cachedBuildInfo && now - cachedBuildInfo.checkedAt < 2000) {
    return cachedBuildInfo.info;
  }

  if (process.env.NODE_ENV === 'production') {
    const versionFile = path.resolve(__dirname, 'dist', 'version.json');
    if (fs.existsSync(versionFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(versionFile, 'utf8')) as AppBuildInfo;
        if (parsed && typeof parsed.buildId === 'string' && parsed.buildId.length > 0) {
          cachedBuildInfo = { info: parsed, checkedAt: now };
          return parsed;
        }
      } catch {
        // fallback to live hash below
      }
    }
  }

  const info = computeAppBuildInfo(__dirname);
  cachedBuildInfo = { info, checkedAt: now };
  return info;
}

function sendAppVersionResponse(_req: express.Request, res: express.Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.json(getCurrentAppBuildInfo());
}

app.get('/api/app-version', sendAppVersionResponse);
app.get('/version.json', sendAppVersionResponse);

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
          if (
            filePath.endsWith('sw.js') ||
            filePath.endsWith('sz-sw-offline.js') ||
            filePath.endsWith('manifest.webmanifest') ||
            filePath.endsWith('version.json') ||
            filePath.endsWith('index.html')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
          if (filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hassaan server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
