import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { issueSignedToken } from '@vercel/blob';
import {
  handleUpload,
  handleUploadPresigned,
  type HandleUploadBody,
  type HandleUploadPresignedBody,
} from '@vercel/blob/client';
import nodemailer, { type Transporter } from 'nodemailer';
import {
  buildAdminDecisionEmail,
  buildAdminPurchaseAlertEmail,
  buildCoursePurchaseWaitEmail,
  buildWelcomeEmail,
} from './emailTemplates.ts';
import { BASELINE_PRICING } from './src/data/baselinePricing.ts';

const IS_VERCEL = Boolean(process.env.VERCEL);
if (!IS_VERCEL) {
  dotenv.config();
}

function ensureDirSafe(dirPath: string): void {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  } catch {
    // Non-fatal on read-only serverless filesystems
  }
}

interface FirebaseConfigFile {
  projectId: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

const DEFAULT_PUBLIC_FIREBASE_CONFIG: FirebaseConfigFile = {
  projectId: 'warm-biplane-cv85f',
  appId: '1:13405239204:web:ed3d3b63ad14e065c3b331',
  firestoreDatabaseId: 'ai-studio-daf3be92-9356-4b72-83cd-4ae49e4d6e37',
};

function loadFirebaseConfig(): FirebaseConfigFile {
  const candidateDirs: string[] = [process.cwd()];
  if (typeof __dirname === 'string' && __dirname) {
    candidateDirs.push(__dirname);
  }

  for (const dir of candidateDirs) {
    try {
      const candidate = path.resolve(dir, 'firebase-applet-config.json');
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf-8')) as Partial<FirebaseConfigFile>;
        if (parsed && typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
          return {
            projectId: parsed.projectId.trim(),
            appId: parsed.appId,
            firestoreDatabaseId: parsed.firestoreDatabaseId,
          };
        }
      }
    } catch {
      // Try next candidate path or fallback
    }
  }
  return DEFAULT_PUBLIC_FIREBASE_CONFIG;
}

const firebaseConfig: FirebaseConfigFile = loadFirebaseConfig();

interface DecodedFirebaseToken {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  firebase?: { identities?: Record<string, unknown>; sign_in_provider?: string };
}

const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedFirebaseCerts: Record<string, string> = {};
let cachedFirebaseCertsExpiresAt = 0;

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && now < cachedFirebaseCertsExpiresAt && Object.keys(cachedFirebaseCerts).length > 0) {
    return cachedFirebaseCerts;
  }
  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) {
    if (Object.keys(cachedFirebaseCerts).length > 0) {
      return cachedFirebaseCerts;
    }
    throw new Error(`Unable to fetch Firebase public certificates (HTTP ${res.status}).`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  cachedFirebaseCerts = certs;
  cachedFirebaseCertsExpiresAt = Date.now() + maxAgeSeconds * 1000;
  return cachedFirebaseCerts;
}

async function verifyFirebaseIdToken(token: string): Promise<DecodedFirebaseToken> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Firebase ID token format.');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8')) as {
    alg?: unknown;
    kid?: unknown;
  };
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Unsupported Firebase ID token algorithm or missing key ID.');
  }

  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
    aud?: unknown;
    iss?: unknown;
    sub?: unknown;
    exp?: unknown;
    iat?: unknown;
    auth_time?: unknown;
    email?: unknown;
    email_verified?: unknown;
    name?: unknown;
    firebase?: { identities?: Record<string, unknown>; sign_in_provider?: string };
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${firebaseConfig.projectId}`;
  if (typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 128) {
    throw new Error('Invalid Firebase token subject.');
  }
  if (payload.aud !== firebaseConfig.projectId) {
    throw new Error('Firebase token audience mismatch.');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Firebase token issuer mismatch.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase ID token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Firebase ID token issued-at timestamp is invalid.');
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) {
    throw new Error('Firebase ID token auth_time is invalid.');
  }

  let certs = await getFirebasePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getFirebasePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Firebase ID token signing key not found.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = Buffer.from(signatureB64, 'base64url');
  if (!verifier.verify(certPem, sigBuf)) {
    throw new Error('Firebase ID token signature verification failed.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    email_verified: typeof payload.email_verified === 'boolean' ? payload.email_verified : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    firebase: payload.firebase,
  };
}

const cleanEnvValue = (val?: string) => (val || '').replace(/^["']|["']$/g, '').trim();
const GMAIL_APP_PASSWORD = cleanEnvValue(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, '');
const RESEND_API_KEY = cleanEnvValue(process.env.RESEND_API_KEY);
const RESEND_FROM_EMAIL = cleanEnvValue(process.env.RESEND_FROM_EMAIL) || 'alphorix <onboarding@resend.dev>';
const HAS_RESEND = Boolean(RESEND_API_KEY);
const BLOB_READ_WRITE_TOKEN = cleanEnvValue(process.env.BLOB_READ_WRITE_TOKEN);
const BLOB_STORE_ID = cleanEnvValue(process.env.BLOB_STORE_ID);
const BLOB_WEBHOOK_PUBLIC_KEY = cleanEnvValue(process.env.BLOB_WEBHOOK_PUBLIC_KEY);
const HAS_BLOB_STORAGE = Boolean(BLOB_READ_WRITE_TOKEN || BLOB_STORE_ID);
const fallbackHmacSeed = GMAIL_APP_PASSWORD || RESEND_API_KEY || '';
const HMAC_SECRET =
  process.env.PAYMENT_HMAC_SECRET && process.env.PAYMENT_HMAC_SECRET.length >= 16
    ? process.env.PAYMENT_HMAC_SECRET
    : fallbackHmacSeed
      ? crypto
          .createHmac('sha256', fallbackHmacSeed)
          .update(firebaseConfig.appId || firebaseConfig.projectId)
          .digest('hex')
      : crypto.randomBytes(32).toString('hex');

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID?.trim() || '';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
const HAS_RAZORPAY = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
const AUTOMATION_GMAIL_USER = 'alphorix.trades@gmail.com';
const rawEnvGmailUser = cleanEnvValue(process.env.GMAIL_USER);
let activeGmailUser =
  rawEnvGmailUser && rawEnvGmailUser.toLowerCase() !== 'abisheikkirubakaran@gmail.com'
    ? rawEnvGmailUser
    : AUTOMATION_GMAIL_USER;
const HAS_GMAIL_CREDENTIALS = Boolean(activeGmailUser && GMAIL_APP_PASSWORD);
const BOOTSTRAP_ADMIN_EMAIL = 'alphorix.trade@gmail.com';
const ADMIN_EMAILS = ['alphorix.trade@gmail.com'];
const ADMIN_PAYMENT_NOTIFY_EMAIL = 'alphorix.trades@gmail.com';
const WRITABLE_BASE_DIR = IS_VERCEL ? os.tmpdir() : process.cwd();
const VIDEO_UPLOAD_DIR = path.resolve(WRITABLE_BASE_DIR, 'uploads', 'videos');
const IMAGE_UPLOAD_DIR = path.resolve(WRITABLE_BASE_DIR, 'uploads', 'images');
const WELCOME_LOG_DIR = path.resolve(WRITABLE_BASE_DIR, 'data');
const WELCOME_SENT_FILE = path.resolve(WELCOME_LOG_DIR, 'welcome_sent.json');
const MAX_VIDEO_BYTES = 150 * 1024 * 1024; // 150 MB
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

type SmtpState = 'unconfigured' | 'ready' | 'auth_failed';
let smtpState: SmtpState = HAS_GMAIL_CREDENTIALS || HAS_RESEND ? 'ready' : 'unconfigured';
let smtpLastError: string | null = null;

function maskEmailAddress(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '';
  const local = parts[0];
  const maskedLocal = local.length <= 2 ? `${local[0] || '*'}*` : `${local.slice(0, 2)}***`;
  return `${maskedLocal}@${parts[1]}`;
}

function buildGmailTransporter(
  user: string,
  pass: string,
  transportMode: 'ssl_465' | 'starttls_587' = 'ssl_465'
) {
  return nodemailer.createTransport({
    name: 'gmail.com',
    host: 'smtp.gmail.com',
    port: transportMode === 'ssl_465' ? 465 : 587,
    secure: transportMode === 'ssl_465',
    ...(transportMode === 'starttls_587' ? { requireTLS: true } : {}),
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
    auth: { user, pass },
  });
}

let activeSmtpTransportMode: 'ssl_465' | 'starttls_587' = 'ssl_465';
let gmailTransporter: Transporter | null = HAS_GMAIL_CREDENTIALS
  ? buildGmailTransporter(activeGmailUser, GMAIL_APP_PASSWORD, activeSmtpTransportMode)
  : null;

async function verifyOrRecoverGmailTransporter(): Promise<void> {
  if (!HAS_GMAIL_CREDENTIALS || !gmailTransporter) return;

  const candidates = Array.from(
    new Set(
      [activeGmailUser, AUTOMATION_GMAIL_USER, BOOTSTRAP_ADMIN_EMAIL]
        .map((e) => e.trim())
        .filter(Boolean)
    )
  );
  const transportModes: Array<'ssl_465' | 'starttls_587'> =
    activeSmtpTransportMode === 'ssl_465'
      ? ['ssl_465', 'starttls_587']
      : ['starttls_587', 'ssl_465'];

  let lastErr: unknown = null;
  for (const mode of transportModes) {
    for (const candidateUser of candidates) {
      try {
        const transporter: Transporter =
          candidateUser === activeGmailUser && mode === activeSmtpTransportMode && gmailTransporter
            ? gmailTransporter
            : buildGmailTransporter(candidateUser, GMAIL_APP_PASSWORD, mode);
        await transporter.verify();
        activeGmailUser = candidateUser;
        activeSmtpTransportMode = mode;
        gmailTransporter = transporter;
        smtpState = 'ready';
        smtpLastError = null;
        console.log(
          `Gmail SMTP verified cleanly for ${maskEmailAddress(activeGmailUser)} (${mode}).`
        );
        return;
      } catch (error) {
        lastErr = error;
        if (isSmtpAuthError(error)) {
          continue;
        }
      }
    }
  }

  const errObj =
    lastErr && typeof lastErr === 'object'
      ? (lastErr as { code?: string; responseCode?: number; response?: string; message?: string })
      : {};
  const rawSummary = `${errObj.code || ''} ${errObj.responseCode || ''} ${errObj.response || errObj.message || ''}`
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);

  if (isSmtpAuthError(lastErr)) {
    smtpLastError =
      `Google rejected SMTP login (${rawSummary || '535-5.7.8'}). Make sure Secret GMAIL_USER is alphorix.trades@gmail.com and GMAIL_APP_PASSWORD is the 16-letter App Password from myaccount.google.com/apppasswords.`;
    smtpState = HAS_RESEND ? 'ready' : 'auth_failed';
    console.warn(
      `Gmail SMTP login rejected for ${candidates.map(maskEmailAddress).join(', ')}: ${rawSummary}`
    );
  } else {
    smtpLastError = rawSummary || 'SMTP verification failed';
    console.warn('Gmail SMTP verification warning:', smtpLastError);
  }
}

ensureDirSafe(WELCOME_LOG_DIR);
const sentWelcomeUids = new Set<string>();
try {
  if (fs.existsSync(WELCOME_SENT_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(WELCOME_SENT_FILE, 'utf-8'));
    if (Array.isArray(parsed)) {
      for (const uid of parsed) {
        if (typeof uid === 'string' && uid) sentWelcomeUids.add(uid);
      }
    }
  }
} catch {
  // Start with empty welcome ledger if corrupt
}

function addBoundedSetItem(set: Set<string>, value: string, maxSize = 2000): void {
  if (set.size >= maxSize) {
    const oldest = set.values().next().value;
    if (typeof oldest === 'string') set.delete(oldest);
  }
  set.add(value);
}

function setBoundedMapValue<K, V>(map: Map<K, V>, key: K, value: V, maxSize = 2000): void {
  if (map.size >= maxSize && !map.has(key)) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) map.delete(oldestKey);
  }
  map.set(key, value);
}

function recordWelcomeSentUid(uid: string): void {
  addBoundedSetItem(sentWelcomeUids, uid, 5000);
  try {
    fs.writeFileSync(WELCOME_SENT_FILE, JSON.stringify(Array.from(sentWelcomeUids)), 'utf-8');
  } catch {
    // Non-fatal persistence fallback
  }
}

const DEFAULT_CANONICAL_APP_ORIGIN = 'https://alphorix-trades.vercel.app';

function getAllowedAppHostnames(): Set<string> {
  const allowed = new Set<string>([
    'alphorix-trades.vercel.app',
    'localhost',
    '127.0.0.1',
    '[::1]',
  ]);
  for (const raw of [
    process.env.APP_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    const cleaned = cleanEnvValue(raw);
    if (!cleaned || cleaned === 'MY_APP_URL') continue;
    try {
      const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
      const hostname = new URL(normalized).hostname.toLowerCase();
      if (hostname) allowed.add(hostname);
    } catch {
      // Ignore invalid env host strings
    }
  }
  return allowed;
}

function isAllowedHostHeader(rawHost: string): boolean {
  const trimmed = rawHost.trim().toLowerCase();
  if (!trimmed || trimmed.length > 200) return false;
  let hostname = trimmed;
  if (trimmed.startsWith('[')) {
    const endBracket = trimmed.indexOf(']');
    hostname = endBracket > 0 ? trimmed.slice(0, endBracket + 1) : trimmed;
  } else {
    hostname = trimmed.replace(/:\d+$/, '');
  }
  if (!hostname) return false;

  const allowedExact = getAllowedAppHostnames();
  if (allowedExact.has(hostname)) return true;
  if (/^alphorix-trades-[a-z0-9-]+\.vercel\.app$/.test(hostname)) return true;
  if (/^[a-z0-9-]+\.([a-z0-9-]+\.)?run\.app$/.test(hostname)) return true;
  return false;
}

function resolveAppOrigin(req: express.Request): string {
  const envUrl = cleanEnvValue(process.env.APP_URL);
  if (envUrl && /^https?:\/\//i.test(envUrl) && envUrl !== 'MY_APP_URL') {
    return envUrl.replace(/\/+$/, '');
  }
  const fwdProto =
    typeof req.headers['x-forwarded-proto'] === 'string'
      ? req.headers['x-forwarded-proto'].split(',')[0].trim()
      : '';
  const proto = fwdProto === 'https' || fwdProto === 'http' ? fwdProto : req.protocol || 'https';
  const fwdHost =
    typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : '';
  const candidateHost = (fwdHost || req.get('host') || '').replace(/[^a-zA-Z0-9.:\-[\]]/g, '');
  if (candidateHost && isAllowedHostHeader(candidateHost)) {
    return `${proto}://${candidateHost}`;
  }
  return DEFAULT_CANONICAL_APP_ORIGIN;
}

function isSmtpAuthError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as { code?: string; responseCode?: number; message?: string; response?: string };
  const text = `${errObj.message || ''} ${errObj.response || ''}`;
  return (
    errObj.code === 'EAUTH' ||
    errObj.responseCode === 535 ||
    text.includes('535-5.7.8') ||
    text.includes('Username and Password not accepted')
  );
}

interface EmailDeliveryLogEntry {
  timestamp: string;
  emailType: string;
  toHint: string;
  sent: boolean;
  detail: string;
}

const recentEmailLogs: EmailDeliveryLogEntry[] = [];
const recentWelcomeCooldown = new Map<string, number>();
const welcomeSendCountByUid = new Map<string, number>();
const pendingWelcomeUids = new Set<string>();
const sentPurchaseOrderIds = new Set<string>();
const recentDecisionEmailCooldown = new Map<string, number>();

function resolveDecodedEmail(decoded: {
  email?: string;
  firebase?: { identities?: Record<string, unknown> };
}): string {
  if (typeof decoded.email === 'string' && decoded.email.trim()) {
    return decoded.email.trim();
  }
  const idEmails = decoded.firebase?.identities?.email;
  if (Array.isArray(idEmails)) {
    for (const item of idEmails) {
      if (typeof item === 'string' && item.trim()) {
        return item.trim();
      }
    }
  }
  return '';
}

async function resolveRegisteredStudentName(params: {
  uid: string;
  idToken: string;
  bodyName?: unknown;
  decodedName?: unknown;
  fallbackEmail?: string;
}): Promise<string> {
  const fromBody = typeof params.bodyName === 'string' ? params.bodyName.trim().slice(0, 80) : '';
  if (fromBody) return fromBody;

  const userFields = await fetchFirestoreDocWithToken('users', params.uid, params.idToken);
  const fromProfile = userFields?.displayName?.stringValue?.trim().slice(0, 80) || '';
  if (fromProfile) return fromProfile;

  const fromToken = typeof params.decodedName === 'string' ? params.decodedName.trim().slice(0, 80) : '';
  if (fromToken) return fromToken;

  const emailLocal = (params.fallbackEmail || '').split('@')[0]?.trim() || '';
  return emailLocal || 'Student';
}

function pushEmailLog(entry: EmailDeliveryLogEntry): void {
  recentEmailLogs.unshift(entry);
  if (recentEmailLogs.length > 25) {
    recentEmailLogs.length = 25;
  }
}

const STRICT_EMAIL_REGEX = /^[^\s@<>()[\]\\,;:\"]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

function sanitizeHeaderValue(value: string, maxLen = 200): string {
  return value.replace(/[\r\n\0\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, maxLen);
}

async function sendAcademyEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  emailType?: string;
}): Promise<{ sent: boolean; reason: string | null }> {
  const emailType = params.emailType || 'academy_email';
  const cleanTo = sanitizeHeaderValue(params.to, 120);
  const cleanSubject = sanitizeHeaderValue(params.subject, 200) || 'alphorix Trading Academy Notice';
  if (!STRICT_EMAIL_REGEX.test(cleanTo)) {
    return { sent: false, reason: 'invalid_recipient' };
  }
  const toHint = maskEmailAddress(cleanTo) || 'recipient';

  await ensureSmtpVerifiedOnce();

  // 1. Primary: Gmail SMTP via Nodemailer (tries active port, falls back to 587 STARTTLS if connection fails)
  if (HAS_GMAIL_CREDENTIALS && activeGmailUser && smtpState !== 'auth_failed') {
    const attemptSend = async (mode: 'ssl_465' | 'starttls_587') => {
      const transporter =
        mode === activeSmtpTransportMode && gmailTransporter
          ? gmailTransporter
          : buildGmailTransporter(activeGmailUser, GMAIL_APP_PASSWORD, mode);
      const info = await transporter.sendMail({
        from: `"alphorix Trading Academy" <${activeGmailUser}>`,
        to: cleanTo,
        subject: cleanSubject,
        text: params.text,
        messageId: `<${crypto.randomUUID()}@gmail.com>`,
        ...(params.html ? { html: params.html } : {}),
      });
      if (mode !== activeSmtpTransportMode) {
        activeSmtpTransportMode = mode;
        gmailTransporter = transporter;
      }
      return info;
    };

    let sendError: unknown = null;
    const modesToTry: Array<'ssl_465' | 'starttls_587'> =
      activeSmtpTransportMode === 'ssl_465'
        ? ['ssl_465', 'starttls_587']
        : ['starttls_587', 'ssl_465'];

    for (const mode of modesToTry) {
      try {
        const info = await attemptSend(mode);
        const acceptedCount = Array.isArray(info.accepted) ? info.accepted.length : 0;
        if (acceptedCount > 0) {
          smtpLastError = null;
          smtpState = 'ready';
          pushEmailLog({
            timestamp: new Date().toISOString(),
            emailType,
            toHint,
            sent: true,
            detail: `Accepted via Gmail SMTP (${mode}: ${String(info.response || '250 OK').slice(0, 50)})`,
          });
          console.log(`[Email Sent] ${emailType} -> ${toHint} (${info.messageId || 'ok'})`);
          return { sent: true, reason: null };
        }
        pushEmailLog({
          timestamp: new Date().toISOString(),
          emailType,
          toHint,
          sent: false,
          detail: `SMTP did not accept recipient (${Array.isArray(info.rejected) ? info.rejected.length : 0} rejected)`,
        });
        return { sent: false, reason: 'smtp_rejected' };
      } catch (error) {
        sendError = error;
        if (isSmtpAuthError(error)) {
          break;
        }
      }
    }

    if (sendError) {
      if (isSmtpAuthError(sendError)) {
        smtpLastError =
          'Google SMTP rejected login (535-5.7.8). Ensure GMAIL_USER is alphorix.trades@gmail.com and GMAIL_APP_PASSWORD is its 16-character Google App Password.';
        smtpState = HAS_RESEND ? 'ready' : 'auth_failed';
        console.warn(`Gmail SMTP login rejected for ${maskEmailAddress(activeGmailUser)} (535-5.7.8).`);
        if (!HAS_RESEND) {
          pushEmailLog({
            timestamp: new Date().toISOString(),
            emailType,
            toHint,
            sent: false,
            detail: 'Gmail SMTP auth failed (535-5.7.8)',
          });
          return { sent: false, reason: 'smtp_auth_failed' };
        }
      } else {
        const msg = sendError instanceof Error ? sendError.message : String(sendError);
        smtpLastError = msg.slice(0, 180);
        console.warn('Gmail SMTP send failed:', msg);
        if (!HAS_RESEND) {
          pushEmailLog({
            timestamp: new Date().toISOString(),
            emailType,
            toHint,
            sent: false,
            detail: msg.slice(0, 100),
          });
          return { sent: false, reason: 'smtp_send_failed' };
        }
      }
    }
  }

  // 2. Automated HTTPS fallback: Resend API if RESEND_API_KEY is configured
  if (HAS_RESEND) {
    try {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: RESEND_FROM_EMAIL,
          to: [cleanTo],
          subject: cleanSubject,
          text: params.text,
          ...(params.html ? { html: params.html } : {}),
        }),
      });
      if (resendRes.ok) {
        pushEmailLog({
          timestamp: new Date().toISOString(),
          emailType,
          toHint,
          sent: true,
          detail: 'Delivered via Resend API',
        });
        return { sent: true, reason: null };
      }
      const errBody = await resendRes.text();
      console.warn('Resend email API returned error:', errBody);
      pushEmailLog({
        timestamp: new Date().toISOString(),
        emailType,
        toHint,
        sent: false,
        detail: `Resend API error (${resendRes.status})`,
      });
      return { sent: false, reason: 'resend_send_failed' };
    } catch (error) {
      console.warn('Resend email request failed:', error instanceof Error ? error.message : String(error));
      return { sent: false, reason: 'resend_send_failed' };
    }
  }

  pushEmailLog({
    timestamp: new Date().toISOString(),
    emailType,
    toHint,
    sent: false,
    detail: smtpState === 'auth_failed' ? 'SMTP auth failed' : 'Email credentials not configured',
  });
  return {
    sent: false,
    reason: smtpState === 'auth_failed' ? 'smtp_auth_failed' : 'not_configured',
  };
}

ensureDirSafe(VIDEO_UPLOAD_DIR);
ensureDirSafe(IMAGE_UPLOAD_DIR);

const ALLOWED_VIDEO_MIME_EXT: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-m4v': '.m4v',
};
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v']);

const ALLOWED_IMAGE_MIME_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/webp': '.webp',
};
const ALLOWED_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

type FirestoreValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
};

function extractNumber(val?: FirestoreValue): number | null {
  if (!val) return null;
  if (typeof val.integerValue === 'string') return Number(val.integerValue);
  if (typeof val.doubleValue === 'number') return val.doubleValue;
  return null;
}

async function fetchFirestoreDocWithToken(
  collectionPath: string,
  docId: string,
  idToken: string
): Promise<Record<string, FirestoreValue> | null> {
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/${collectionPath}/${encodeURIComponent(docId)}`;

  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { fields?: Record<string, FirestoreValue> };
    return json.fields ?? null;
  } catch {
    return null;
  }
}

async function checkMentorshipSlotAvailability(idToken: string): Promise<{
  open: boolean;
  batchNumber: number;
  filledSlots: number;
  totalCapacity: number;
}> {
  const fsFields = await fetchFirestoreDocWithToken('settings', 'mentorship', idToken);
  if (!fsFields) {
    return { open: true, batchNumber: 1, filledSlots: 0, totalCapacity: 10 };
  }
  const batchNumber = extractNumber(fsFields.batchNumber) ?? 1;
  const totalCapacity = extractNumber(fsFields.totalCapacity) ?? 10;
  const filledSlots = extractNumber(fsFields.filledSlots) ?? 0;
  const manuallyClosed = fsFields.manuallyClosed?.booleanValue ?? false;
  return {
    open: !manuallyClosed && filledSlots < totalCapacity,
    batchNumber,
    filledSlots,
    totalCapacity,
  };
}

async function resolveAuthoritativeCourse(courseId: string, idToken: string) {
  if (!/^[a-zA-Z0-9_-]{2,128}$/.test(courseId)) return null;

  const fsFields = await fetchFirestoreDocWithToken('courses', courseId, idToken);
  if (fsFields) {
    const title = fsFields.title?.stringValue;
    const priceInr = extractNumber(fsFields.priceInr);
    const published = fsFields.published?.booleanValue;
    if (title && priceInr !== null && published !== false) {
      return { id: courseId, title, priceInr: Math.round(priceInr) };
    }
  }

  return BASELINE_PRICING[courseId] ?? null;
}

async function resolveAuthoritativeCoupon(
  rawCode: string | undefined,
  subtotalInr: number,
  idToken: string
) {
  const code = (rawCode || '').trim().toUpperCase();
  if (!code) {
    return { valid: false, code: '', discountInr: 0, description: '' };
  }
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) {
    return { valid: false, code, discountInr: 0, description: 'Invalid coupon format' };
  }

  let coupon: {
    code: string;
    discountType: 'percent' | 'flat';
    discountValue: number;
    minOrderInr: number;
    maxDiscountInr: number;
    active: boolean;
    description: string;
  } | null = null;
  const fsFields = await fetchFirestoreDocWithToken('coupons', code, idToken);
  if (fsFields) {
    const discountType = fsFields.discountType?.stringValue;
    const discountValue = extractNumber(fsFields.discountValue);
    const minOrderInr = extractNumber(fsFields.minOrderInr) ?? 0;
    const maxDiscountInr = extractNumber(fsFields.maxDiscountInr) ?? 0;
    const active = fsFields.active?.booleanValue ?? false;
    const description = fsFields.description?.stringValue ?? '';
    if ((discountType === 'percent' || discountType === 'flat') && discountValue !== null) {
      coupon = {
        code,
        discountType,
        discountValue,
        minOrderInr,
        maxDiscountInr,
        active,
        description,
      };
    }
  }

  if (!coupon || !coupon.active) {
    return { valid: false, code, discountInr: 0, description: 'Coupon is invalid or inactive' };
  }
  if (subtotalInr < coupon.minOrderInr) {
    return {
      valid: false,
      code,
      discountInr: 0,
      description: `Minimum order of Rs. ${coupon.minOrderInr.toLocaleString('en-IN')} required`,
    };
  }

  let discountInr =
    coupon.discountType === 'percent'
      ? Math.round((subtotalInr * coupon.discountValue) / 100)
      : coupon.discountValue;

  if (coupon.maxDiscountInr > 0) {
    discountInr = Math.min(discountInr, coupon.maxDiscountInr);
  }
  discountInr = Math.min(discountInr, Math.max(0, subtotalInr - 1));

  return {
    valid: true,
    code,
    discountInr,
    description: coupon.description,
  };
}

function signPayload(payloadObj: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', HMAC_SECRET).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

function verifySignedPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', HMAC_SECRET).update(encoded).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf-8');
  const expBuf = Buffer.from(expected, 'utf-8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function verifyBearerUser(req: express.Request) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    const decoded = await verifyFirebaseIdToken(token);
    return { decoded, token };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[Auth] Firebase ID token verification failed:', msg.slice(0, 160));
    return null;
  }
}

async function isAdminUser(
  decoded: {
    uid: string;
    email?: string;
    email_verified?: boolean;
    firebase?: { identities?: Record<string, unknown> };
  },
  _idToken: string
): Promise<boolean> {
  if (decoded.email_verified !== true) return false;
  const candidateEmails: string[] = [];
  if (typeof decoded.email === 'string') candidateEmails.push(decoded.email);
  const idEmails = decoded.firebase?.identities?.email;
  if (Array.isArray(idEmails)) {
    for (const item of idEmails) {
      if (typeof item === 'string') candidateEmails.push(item);
    }
  }
  return candidateEmails.some((e) => ADMIN_EMAILS.includes(e.trim().toLowerCase()));
}

function resolveSafeVideoExtension(contentTypeHeader: string, filenameHeader: string): string | null {
  const mime = contentTypeHeader.split(';')[0].trim().toLowerCase();
  if (mime && ALLOWED_VIDEO_MIME_EXT[mime]) {
    return ALLOWED_VIDEO_MIME_EXT[mime];
  }
  if (!mime || mime === 'application/octet-stream') {
    const ext = path.extname(filenameHeader).toLowerCase();
    if (ALLOWED_VIDEO_EXTS.has(ext)) {
      return ext;
    }
  }
  return null;
}

function resolveSafeImageExtension(contentTypeHeader: string, filenameHeader: string): string | null {
  const mime = contentTypeHeader.split(';')[0].trim().toLowerCase();
  if (mime && ALLOWED_IMAGE_MIME_EXT[mime]) {
    return ALLOWED_IMAGE_MIME_EXT[mime];
  }
  if (!mime || mime === 'application/octet-stream') {
    const ext = path.extname(filenameHeader).toLowerCase();
    if (ALLOWED_IMAGE_EXTS.has(ext)) {
      return ext;
    }
  }
  return null;
}

function hasValidImageMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  if (ext === '.png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (ext === '.jpg' || ext === '.jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === '.webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function hasValidVideoMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 12) return false;
  if (ext === '.webm') {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  if (ext === '.mp4' || ext === '.mov' || ext === '.m4v') {
    const boxType = buf.subarray(4, 8).toString('ascii');
    return boxType === 'ftyp' || boxType === 'moov' || boxType === 'mdat' || boxType === 'wide';
  }
  return false;
}

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function createSlidingRateLimiter(opts: { windowMs: number; maxHits: number; maxEntries?: number }) {
  const store = new Map<string, { count: number; resetAt: number }>();
  const maxEntries = opts.maxEntries ?? 4000;

  return function checkLimit(key: string): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    if (store.size > maxEntries) {
      for (const [k, entry] of store.entries()) {
        if (entry.resetAt <= now || store.size > maxEntries) {
          store.delete(k);
          if (store.size <= maxEntries * 0.8) break;
        }
      }
    }
    const existing = store.get(key);
    if (!existing || existing.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + opts.windowMs });
      return { allowed: true, retryAfterSec: 0 };
    }
    if (existing.count >= opts.maxHits) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      };
    }
    existing.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  };
}

const apiGlobalLimiter = createSlidingRateLimiter({ windowMs: 60_000, maxHits: 120 });
const couponLimiter = createSlidingRateLimiter({ windowMs: 60_000, maxHits: 15 });
const orderCreateLimiter = createSlidingRateLimiter({ windowMs: 60_000, maxHits: 12 });
const orderVerifyLimiter = createSlidingRateLimiter({ windowMs: 60_000, maxHits: 12 });
const welcomeEmailLimiter = createSlidingRateLimiter({ windowMs: 600_000, maxHits: 3 });
const adminApiLimiter = createSlidingRateLimiter({ windowMs: 60_000, maxHits: 45 });

function enforceRateLimit(
  limiter: (key: string) => { allowed: boolean; retryAfterSec: number },
  key: string,
  res: express.Response
): boolean {
  const verdict = limiter(key);
  if (!verdict.allowed) {
    res.setHeader('Retry-After', String(verdict.retryAfterSec));
    res.status(429).json({
      error: `Too many requests. Please wait ${verdict.retryAfterSec} seconds and try again.`,
    });
    return false;
  }
  return true;
}

function isAllowedOriginHeader(originHeader: string): boolean {
  try {
    const parsed = new URL(originHeader);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    return isAllowedHostHeader(parsed.host);
  } catch {
    return false;
  }
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  const protoHeader = req.headers['x-forwarded-proto'];
  if (req.secure || (typeof protoHeader === 'string' && protoHeader.split(',')[0].trim() === 'https')) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (originHeader) {
    if (!isAllowedOriginHeader(originHeader)) {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.status(403).json({ error: 'Cross-origin API request rejected.' });
        return;
      }
    } else {
      res.setHeader('Access-Control-Allow-Origin', originHeader);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Filename');
    }
  }

  if (req.method === 'OPTIONS') {
    if (originHeader && !isAllowedOriginHeader(originHeader)) {
      res.status(403).json({ error: 'Cross-origin preflight rejected.' });
      return;
    }
    res.status(204).end();
    return;
  }

  const clientIp = getClientIp(req);
  if (!enforceRateLimit(apiGlobalLimiter, `ip:${clientIp}`, res)) {
    return;
  }
  next();
});

app.use(express.json({ limit: '64kb' }));

function wrapAsyncRoute(
  fn: (req: express.Request, res: express.Response, next: express.NextFunction) => Promise<void>
): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

let smtpInitPromise: Promise<void> | null = null;
function ensureSmtpVerifiedOnce(): Promise<void> {
  if (!smtpInitPromise) {
    smtpInitPromise = verifyOrRecoverGmailTransporter().catch(() => {
      // Non-fatal fallback
    });
  }
  return smtpInitPromise;
}

const PUBLIC_VIDEOS_DIR = path.resolve(process.cwd(), 'public', 'videos');
ensureDirSafe(PUBLIC_VIDEOS_DIR);

app.use(
  '/videos',
  express.static(PUBLIC_VIDEOS_DIR, {
    dotfiles: 'deny',
    index: false,
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('Accept-Ranges', 'bytes');
    },
  }),
  (_req, res) => {
    res.status(404).json({ error: 'Video asset not found.' });
  }
);

app.use(
  '/uploads/videos',
  express.static(VIDEO_UPLOAD_DIR, {
    dotfiles: 'deny',
    index: false,
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('Accept-Ranges', 'bytes');
    },
  }),
  (_req, res) => {
    res.status(404).json({ error: 'Uploaded video not found.' });
  }
);

app.use(
  '/uploads/images',
  express.static(IMAGE_UPLOAD_DIR, {
    dotfiles: 'deny',
    index: false,
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    },
  }),
  (_req, res) => {
    res.status(404).json({ error: 'Uploaded QR image not found.' });
  }
);

app.get('/api/admin/upload-config', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: 'Administrator verification required.' });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }

  const blobMode = BLOB_STORE_ID
    ? 'presigned_oidc'
    : BLOB_READ_WRITE_TOKEN
      ? 'client_token'
      : 'none';

  res.json({
    isVercel: IS_VERCEL,
    hasBlobStorage: HAS_BLOB_STORAGE,
    blobMode,
    maxVideoBytes: MAX_VIDEO_BYTES,
    maxImageBytes: MAX_IMAGE_BYTES,
    maxDirectServerBytes: IS_VERCEL ? 4 * 1024 * 1024 : MAX_VIDEO_BYTES,
  });
}));

app.post('/api/admin/blob-upload', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required to upload media.' });
    return;
  }

  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: 'Administrator verification required to upload media.' });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }

  if (!HAS_BLOB_STORAGE) {
    res.status(503).json({
      error: 'Cloud Blob Storage is not connected yet. Connect a Vercel Blob Store first.',
    });
    return;
  }

  const rawBody = req.body as (HandleUploadBody | HandleUploadPresignedBody) | undefined;
  if (
    !rawBody ||
    (rawBody.type !== 'blob.generate-presigned-url' && rawBody.type !== 'blob.generate-client-token') ||
    !rawBody.payload?.pathname
  ) {
    res.status(400).json({ error: 'Invalid cloud upload token request.' });
    return;
  }

  const validateBlobPath = (pathname: string) => {
    const cleanPath = String(pathname || '').trim();
    const isVideoPath = /^lesson-videos\/vid_[a-zA-Z0-9._-]{3,90}\.(mp4|webm|mov|m4v)$/i.test(cleanPath);
    const isImagePath = /^qr-images\/qr_[a-zA-Z0-9._-]{3,90}\.(png|jpe?g|webp)$/i.test(cleanPath);
    if (!isVideoPath && !isImagePath) {
      throw new Error('Unsupported upload pathname or media format.');
    }
    return {
      cleanPath,
      allowedContentTypes: isVideoPath
        ? ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v', 'application/octet-stream']
        : ['image/png', 'image/jpeg', 'image/webp'],
      maximumSizeInBytes: isVideoPath ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES,
    };
  };

  try {
    if (rawBody.type === 'blob.generate-presigned-url') {
      const headerOidcRaw = req.headers['x-vercel-oidc-token'];
      const headerOidc =
        typeof headerOidcRaw === 'string' && headerOidcRaw.trim()
          ? headerOidcRaw.trim()
          : undefined;
      const envOidc = cleanEnvValue(process.env.VERCEL_OIDC_TOKEN) || undefined;
      const oidcToken = headerOidc || envOidc;

      const jsonResponse = await handleUploadPresigned({
        request: req,
        body: rawBody,
        webhookPublicKey: BLOB_WEBHOOK_PUBLIC_KEY || 'presign_token_issuance_only',
        getSignedToken: async (pathname) => {
          const validated = validateBlobPath(pathname);
          const validUntil = Date.now() + 15 * 60 * 1000;
          const signedToken = await issueSignedToken({
            pathname: validated.cleanPath,
            operations: ['put'],
            validUntil,
            allowedContentTypes: validated.allowedContentTypes,
            maximumSizeInBytes: validated.maximumSizeInBytes,
            ...(BLOB_STORE_ID ? { storeId: BLOB_STORE_ID } : {}),
            ...(oidcToken ? { oidcToken } : {}),
            ...(!oidcToken && BLOB_READ_WRITE_TOKEN ? { token: BLOB_READ_WRITE_TOKEN } : {}),
          });
          return {
            token: signedToken,
            urlOptions: {
              validUntil,
              allowedContentTypes: validated.allowedContentTypes,
              maximumSizeInBytes: validated.maximumSizeInBytes,
              addRandomSuffix: true,
              allowOverwrite: false,
            },
          };
        },
      });
      res.json(jsonResponse);
      return;
    }

    if (rawBody.type === 'blob.generate-client-token') {
      if (!BLOB_READ_WRITE_TOKEN) {
        res.status(400).json({ error: 'Use presigned OIDC upload for this store.' });
        return;
      }
      const jsonResponse = await handleUpload({
        token: BLOB_READ_WRITE_TOKEN,
        request: req,
        body: rawBody,
        onBeforeGenerateToken: async (pathname) => {
          const validated = validateBlobPath(pathname);
          return {
            allowedContentTypes: validated.allowedContentTypes,
            maximumSizeInBytes: validated.maximumSizeInBytes,
            addRandomSuffix: true,
            allowOverwrite: false,
            validUntil: Date.now() + 15 * 60 * 1000,
          };
        },
      });
      res.json(jsonResponse);
      return;
    }

    res.status(400).json({ error: 'Unsupported upload event type.' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to authorize cloud media upload.';
    res.status(400).json({ error: message });
  }
}));

app.post('/api/admin/upload-image', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required to upload QR image.' });
    return;
  }

  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: 'Administrator verification required to upload QR image.' });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }

  const contentTypeHeader = typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : '';
  const filenameHeader = typeof req.headers['x-filename'] === 'string' ? req.headers['x-filename'] : '';
  const ext = resolveSafeImageExtension(contentTypeHeader, filenameHeader);
  if (!ext) {
    res.status(400).json({ error: 'Unsupported image format. Upload a PNG, JPG, or WebP QR code image.' });
    return;
  }

  const contentLength = Number(req.headers['content-length'] || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
    res.status(413).json({ error: 'QR image exceeds the 5 MB upload limit.' });
    return;
  }

  const safeFilename = `qr_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  const targetPath = path.resolve(IMAGE_UPLOAD_DIR, safeFilename);
  if (!targetPath.startsWith(IMAGE_UPLOAD_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid image destination path.' });
    return;
  }

  let totalBytes = 0;
  let aborted = false;
  let completed = false;
  let magicChecked = false;
  let headBuffer: Buffer = Buffer.alloc(0);
  const writeStream = fs.createWriteStream(targetPath, { flags: 'wx' });

  const cleanupPartial = () => {
    fs.unlink(targetPath, () => {
      // Ignore cleanup errors
    });
  };

  req.on('data', (chunk: Buffer) => {
    if (aborted) return;
    if (!magicChecked) {
      headBuffer = Buffer.concat([headBuffer, chunk.subarray(0, 16)]);
      if (headBuffer.length >= 12) {
        magicChecked = true;
        if (!hasValidImageMagicBytes(headBuffer, ext)) {
          aborted = true;
          req.pause();
          writeStream.destroy();
          cleanupPartial();
          if (!res.headersSent) {
            res.status(400).json({ error: 'Invalid image file signature. Only PNG, JPG, or WebP files are accepted.' });
          }
          return;
        }
      }
    }
    totalBytes += chunk.length;
    if (totalBytes > MAX_IMAGE_BYTES) {
      aborted = true;
      req.pause();
      writeStream.destroy();
      cleanupPartial();
      if (!res.headersSent) {
        res.status(413).json({ error: 'QR image exceeds the 5 MB upload limit.' });
      }
      return;
    }
    if (!writeStream.write(chunk)) {
      req.pause();
      writeStream.once('drain', () => {
        if (!aborted) req.resume();
      });
    }
  });

  req.on('aborted', () => {
    aborted = true;
    writeStream.destroy();
    cleanupPartial();
  });

  req.on('close', () => {
    if (!completed && !aborted) {
      aborted = true;
      writeStream.destroy();
      cleanupPartial();
    }
  });

  req.on('error', () => {
    aborted = true;
    writeStream.destroy();
    cleanupPartial();
    if (!res.headersSent) {
      res.status(500).json({ error: 'QR image upload stream failed.' });
    }
  });

  writeStream.on('error', () => {
    aborted = true;
    cleanupPartial();
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unable to save QR image on server.' });
    }
  });

  req.on('end', () => {
    if (aborted) return;
    if (totalBytes === 0 || (!magicChecked && !hasValidImageMagicBytes(headBuffer, ext))) {
      aborted = true;
      writeStream.destroy();
      cleanupPartial();
      if (!res.headersSent) {
        res.status(400).json({ error: 'Uploaded image file is empty or invalid.' });
      }
      return;
    }
    completed = true;
    writeStream.end(() => {
      if (!aborted && !res.headersSent) {
        res.json({
          url: `/uploads/images/${safeFilename}`,
          filename: safeFilename,
          sizeBytes: totalBytes,
        });
      }
    });
  });
}));

app.post('/api/admin/upload-video', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required to upload course videos.' });
    return;
  }

  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: 'Administrator verification required to upload videos.' });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }

  const contentTypeHeader = typeof req.headers['content-type'] === 'string' ? req.headers['content-type'] : '';
  const filenameHeader = typeof req.headers['x-filename'] === 'string' ? req.headers['x-filename'] : '';
  const ext = resolveSafeVideoExtension(contentTypeHeader, filenameHeader);
  if (!ext) {
    res.status(400).json({ error: 'Unsupported video format. Please upload an MP4, WebM, or MOV file.' });
    return;
  }

  const contentLength = Number(req.headers['content-length'] || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_BYTES) {
    res.status(413).json({ error: 'Video file exceeds the 150 MB upload limit.' });
    return;
  }

  const safeFilename = `vid_${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  const targetPath = path.resolve(VIDEO_UPLOAD_DIR, safeFilename);
  if (!targetPath.startsWith(VIDEO_UPLOAD_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload destination path.' });
    return;
  }

  let totalBytes = 0;
  let aborted = false;
  let completed = false;
  let magicChecked = false;
  let headBuffer: Buffer = Buffer.alloc(0);
  const writeStream = fs.createWriteStream(targetPath, { flags: 'wx' });

  const cleanupPartial = () => {
    fs.unlink(targetPath, () => {
      // Ignore cleanup errors if file was not created yet
    });
  };

  req.on('data', (chunk: Buffer) => {
    if (aborted) return;
    if (!magicChecked) {
      headBuffer = Buffer.concat([headBuffer, chunk.subarray(0, 16)]);
      if (headBuffer.length >= 12) {
        magicChecked = true;
        if (!hasValidVideoMagicBytes(headBuffer, ext)) {
          aborted = true;
          req.pause();
          writeStream.destroy();
          cleanupPartial();
          if (!res.headersSent) {
            res.status(400).json({ error: 'Invalid video file signature. Only MP4, WebM, or MOV files are accepted.' });
          }
          return;
        }
      }
    }
    totalBytes += chunk.length;
    if (totalBytes > MAX_VIDEO_BYTES) {
      aborted = true;
      req.pause();
      writeStream.destroy();
      cleanupPartial();
      if (!res.headersSent) {
        res.status(413).json({ error: 'Video file exceeds the 150 MB upload limit.' });
      }
      return;
    }
    if (!writeStream.write(chunk)) {
      req.pause();
      writeStream.once('drain', () => {
        if (!aborted) req.resume();
      });
    }
  });

  req.on('aborted', () => {
    aborted = true;
    writeStream.destroy();
    cleanupPartial();
  });

  req.on('close', () => {
    if (!completed && !aborted) {
      aborted = true;
      writeStream.destroy();
      cleanupPartial();
    }
  });

  req.on('error', () => {
    aborted = true;
    writeStream.destroy();
    cleanupPartial();
    if (!res.headersSent) {
      res.status(500).json({ error: 'Video upload stream failed.' });
    }
  });

  writeStream.on('error', () => {
    aborted = true;
    cleanupPartial();
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unable to save video file on server.' });
    }
  });

  req.on('end', () => {
    if (aborted) return;
    if (totalBytes === 0 || (!magicChecked && !hasValidVideoMagicBytes(headBuffer, ext))) {
      aborted = true;
      writeStream.destroy();
      cleanupPartial();
      if (!res.headersSent) {
        res.status(400).json({ error: 'Uploaded video file is empty or invalid.' });
      }
      return;
    }
    completed = true;
    writeStream.end(() => {
      if (!aborted && !res.headersSent) {
        res.json({
          url: `/uploads/videos/${safeFilename}`,
          filename: safeFilename,
          sizeBytes: totalBytes,
        });
      }
    });
  });
}));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    gatewayMode: HAS_RAZORPAY ? 'razorpay' : 'manual_upi',
    emailConfigured: smtpState === 'ready' || HAS_RESEND,
    emailStatus: HAS_RESEND && smtpState === 'auth_failed' ? 'ready' : smtpState,
  });
});

app.get('/api/payments/config', (_req, res) => {
  const effectiveStatus = HAS_RESEND && smtpState === 'auth_failed' ? 'ready' : smtpState;
  res.json({
    mode: HAS_RAZORPAY ? 'razorpay' : 'manual_upi',
    keyId: HAS_RAZORPAY ? RAZORPAY_KEY_ID : null,
    supportedMethods: ['UPI', 'Card', 'NetBanking', 'Wallet'],
    currency: 'INR',
    emailConfigured: effectiveStatus === 'ready',
    emailStatus: effectiveStatus,
  });
});

app.get('/api/admin/email-diagnostics', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }

  await ensureSmtpVerifiedOnce();
  const effectiveStatus = HAS_RESEND && smtpState === 'auth_failed' ? 'ready' : smtpState;
  res.json({
    emailStatus: effectiveStatus,
    hasGmailUser: Boolean(activeGmailUser),
    gmailUserHint: activeGmailUser ? maskEmailAddress(activeGmailUser) : '',
    gmailPassLength: GMAIL_APP_PASSWORD.length,
    hasResend: HAS_RESEND,
    lastError: smtpLastError,
    welcomeSentCount: sentWelcomeUids.size,
    recentLogs: recentEmailLogs.slice(0, 10),
  });
}));

app.post('/api/admin/test-email', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }

  const rawTo = typeof req.body?.toEmail === 'string' ? sanitizeHeaderValue(req.body.toEmail, 120) : '';
  const toEmail = rawTo || ADMIN_PAYMENT_NOTIFY_EMAIL;
  if (!STRICT_EMAIL_REGEX.test(toEmail)) {
    res.status(400).json({ error: 'Please enter a valid recipient email address.' });
    return;
  }

  if (HAS_GMAIL_CREDENTIALS && smtpState === 'auth_failed') {
    await verifyOrRecoverGmailTransporter();
  }

  const appOrigin = resolveAppOrigin(req);
  const rendered = buildWelcomeEmail({
    studentName: 'Student',
    exploreCoursesUrl: `${appOrigin}/?view=stages`,
  });

  const emailRes = await sendAcademyEmail({
    to: toEmail,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
    emailType: 'admin_test',
  });

  const effectiveStatus = HAS_RESEND && smtpState === 'auth_failed' ? 'ready' : smtpState;
  res.json({
    sent: emailRes.sent,
    reason: emailRes.reason,
    detail: emailRes.sent
      ? `Test Welcome email delivered to ${toEmail}.`
      : smtpLastError || 'Email credentials are not configured or valid yet.',
    emailStatus: effectiveStatus,
  });
}));

app.post('/api/email/welcome', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required to send welcome email.' });
    return;
  }

  const uid = authResult.decoded.uid;
  const studentEmail = sanitizeHeaderValue(resolveDecodedEmail(authResult.decoded), 120);
  if (!studentEmail || !STRICT_EMAIL_REGEX.test(studentEmail)) {
    res.json({ sent: false, alreadySent: false, reason: 'no_student_email' });
    return;
  }

  if (ADMIN_EMAILS.includes(studentEmail.toLowerCase())) {
    res.json({ sent: false, alreadySent: false, reason: 'admin_skipped' });
    return;
  }

  if (!enforceRateLimit(welcomeEmailLimiter, `welcome:${uid}`, res)) {
    return;
  }

  if (pendingWelcomeUids.has(uid)) {
    res.json({ sent: false, alreadySent: true, reason: 'in_flight' });
    return;
  }

  const isExplicitSignup = req.body?.isExplicitSignup === true;
  const lastCooldown = recentWelcomeCooldown.get(uid) || 0;
  if (Date.now() - lastCooldown < 60_000) {
    res.json({ sent: false, alreadySent: true, reason: 'cooldown_recent' });
    return;
  }

  const priorCount = welcomeSendCountByUid.get(uid) || 0;
  if (sentWelcomeUids.has(uid) && (!isExplicitSignup || priorCount >= 2)) {
    res.json({ sent: false, alreadySent: true, reason: 'already_sent' });
    return;
  }

  pendingWelcomeUids.add(uid);
  try {
    const studentName = await resolveRegisteredStudentName({
      uid,
      idToken: authResult.token,
      bodyName: req.body?.studentName,
      decodedName: authResult.decoded.name,
      fallbackEmail: studentEmail,
    });

    const appOrigin = resolveAppOrigin(req);
    const rendered = buildWelcomeEmail({
      studentName,
      exploreCoursesUrl: `${appOrigin}/?view=stages`,
    });

    const emailRes = await sendAcademyEmail({
      to: studentEmail,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      emailType: 'welcome_signup',
    });

    if (emailRes.sent) {
      setBoundedMapValue(recentWelcomeCooldown, uid, Date.now(), 5000);
      setBoundedMapValue(welcomeSendCountByUid, uid, priorCount + 1, 5000);
      recordWelcomeSentUid(uid);
    }

    res.json({
      sent: emailRes.sent,
      alreadySent: false,
      reason: emailRes.reason,
      recipientHint: maskEmailAddress(studentEmail),
    });
  } finally {
    pendingWelcomeUids.delete(uid);
  }
}));

app.post('/api/payments/validate-coupon', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required to validate coupons.' });
    return;
  }
  if (!enforceRateLimit(couponLimiter, `coupon:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }

  const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId : '';
  const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode : '';
  const course = await resolveAuthoritativeCourse(courseId, authResult.token);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  const couponEval = await resolveAuthoritativeCoupon(couponCode, course.priceInr, authResult.token);
  const totalInr = Math.max(0, course.priceInr - couponEval.discountInr);
  const gstInr = 0;

  res.json({
    ...couponEval,
    subtotalInr: course.priceInr,
    gstInr,
    totalInr,
  });
}));

app.post('/api/payments/create-order', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Please sign in before creating an order.' });
    return;
  }
  if (!enforceRateLimit(orderCreateLimiter, `order:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }

  const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId : '';
  const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode : '';
  const paymentMethod = req.body?.paymentMethod;

  if (!['UPI', 'Card', 'NetBanking', 'Wallet'].includes(paymentMethod)) {
    res.status(400).json({ error: 'Unsupported payment method selected.' });
    return;
  }

  const course = await resolveAuthoritativeCourse(courseId, authResult.token);
  if (!course) {
    res.status(404).json({ error: 'Course not found in catalog.' });
    return;
  }

  if (course.id === 'mentorship') {
    const slotStatus = await checkMentorshipSlotAvailability(authResult.token);
    if (!slotStatus.open) {
      res.status(409).json({
        error: `Mentorship Batch ${slotStatus.batchNumber} (${slotStatus.totalCapacity} slots) is full and closed. Please wait for the admin to launch the next 10 slots.`,
      });
      return;
    }
  }

  const couponEval = await resolveAuthoritativeCoupon(couponCode, course.priceInr, authResult.token);
  const subtotalInr = course.priceInr;
  const discountInr = couponEval.valid ? couponEval.discountInr : 0;
  const totalInr = Math.max(1, subtotalInr - discountInr);
  const gstInr = 0;

  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  const orderId = `ORD_${Date.now()}_${suffix}`;
  const receiptNumber = `ALP-${new Date().getFullYear()}-${suffix}`;

  if (HAS_RAZORPAY) {
    try {
      const credentials = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: totalInr * 100,
          currency: 'INR',
          receipt: receiptNumber,
          notes: {
            orderId,
            courseId: course.id,
            userId: authResult.decoded.uid,
          },
        }),
      });

      if (!rzpRes.ok) {
        const errText = await rzpRes.text();
        console.warn('[Razorpay] Order creation error:', rzpRes.status, errText.slice(0, 300));
        res.status(502).json({ error: 'Payment gateway could not create order. Please try again.' });
        return;
      }

      const rzpData = (await rzpRes.json()) as { id: string; amount: number; currency: string };
      const orderToken = signPayload({
        uid: authResult.decoded.uid,
        orderId,
        receiptNumber,
        courseId: course.id,
        courseTitle: course.title,
        subtotalInr,
        discountInr,
        gstInr,
        totalInr,
        couponCode: couponEval.valid ? couponEval.code : '',
        paymentMethod,
        gatewayOrderId: rzpData.id,
        exp: Date.now() + 30 * 60 * 1000,
      });

      res.json({
        mode: 'razorpay',
        keyId: RAZORPAY_KEY_ID,
        orderId,
        receiptNumber,
        gatewayOrderId: rzpData.id,
        amountPaise: rzpData.amount,
        currency: 'INR',
        courseId: course.id,
        courseTitle: course.title,
        subtotalInr,
        discountInr,
        gstInr,
        totalInr,
        couponCode: couponEval.valid ? couponEval.code : '',
        orderToken,
      });
      return;
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to reach Razorpay Orders API.',
      });
      return;
    }
  }

  const gatewayOrderId = `order_req_${crypto.randomBytes(6).toString('hex')}`;
  const orderToken = signPayload({
    uid: authResult.decoded.uid,
    orderId,
    receiptNumber,
    courseId: course.id,
    courseTitle: course.title,
    subtotalInr,
    discountInr,
    gstInr,
    totalInr,
    couponCode: couponEval.valid ? couponEval.code : '',
    paymentMethod,
    gatewayOrderId,
    exp: Date.now() + 30 * 60 * 1000,
  });

  res.json({
    mode: 'manual_upi',
    keyId: null,
    orderId,
    receiptNumber,
    gatewayOrderId,
    amountPaise: totalInr * 100,
    currency: 'INR',
    courseId: course.id,
    courseTitle: course.title,
    subtotalInr,
    discountInr,
    gstInr,
    totalInr,
    couponCode: couponEval.valid ? couponEval.code : '',
    orderToken,
  });
}));

app.post('/api/payments/verify', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required to verify payment.' });
    return;
  }
  if (!enforceRateLimit(orderVerifyLimiter, `verify:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }

  const orderToken = typeof req.body?.orderToken === 'string' ? req.body.orderToken : '';
  const claims = verifySignedPayload(orderToken);
  if (!claims) {
    res.status(400).json({ error: 'Invalid or tampered order verification token.' });
    return;
  }
  if (claims.uid !== authResult.decoded.uid) {
    res.status(403).json({ error: 'Order ownership mismatch.' });
    return;
  }
  if (typeof claims.exp !== 'number' || Date.now() > claims.exp) {
    res.status(400).json({ error: 'Checkout session expired. Please initiate a fresh order.' });
    return;
  }

  const bodyStudentEmail =
    typeof req.body?.studentEmail === 'string' && STRICT_EMAIL_REGEX.test(sanitizeHeaderValue(req.body.studentEmail, 120))
      ? sanitizeHeaderValue(req.body.studentEmail, 120)
      : '';
  const studentEmail = sanitizeHeaderValue(resolveDecodedEmail(authResult.decoded), 120) || bodyStudentEmail;
  const studentName = sanitizeHeaderValue(
    await resolveRegisteredStudentName({
      uid: authResult.decoded.uid,
      idToken: authResult.token,
      bodyName: req.body?.studentName,
      decodedName: authResult.decoded.name,
      fallbackEmail: studentEmail,
    }),
    80
  );
  const payerUpiId =
    typeof req.body?.payerUpiId === 'string' ? sanitizeHeaderValue(req.body.payerUpiId, 100) : '';
  if (payerUpiId) {
    if (payerUpiId.includes('@')) {
      if (!/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(payerUpiId)) {
        res.status(400).json({ error: 'Please enter a valid UPI ID (e.g. yourname@okaxis) or sender name.' });
        return;
      }
    } else if (!/^[a-zA-Z0-9 ._-]{2,80}$/.test(payerUpiId)) {
      res.status(400).json({ error: 'Please enter a valid UPI ID or sender name.' });
      return;
    }
  }
  const orderId = sanitizeHeaderValue(String(claims.orderId || ''), 128);
  const courseId = sanitizeHeaderValue(String(claims.courseId || ''), 128);
  const courseTitle = sanitizeHeaderValue(String(claims.courseTitle || 'Course'), 120);
  const receiptNumber = sanitizeHeaderValue(String(claims.receiptNumber || ''), 40);
  const totalInr = Number(claims.totalInr || 0);
  if (!/^[a-zA-Z0-9_-]{2,128}$/.test(courseId) || !Number.isFinite(totalInr) || totalInr < 1) {
    res.status(400).json({ error: 'Invalid payment order payload.' });
    return;
  }

  if (courseId === 'mentorship') {
    const slotStatus = await checkMentorshipSlotAvailability(authResult.token);
    if (!slotStatus.open) {
      res.status(409).json({
        error: `Mentorship Batch ${slotStatus.batchNumber} (${slotStatus.totalCapacity} slots) is now full and closed. Please wait for the admin to open the next 10 slots.`,
      });
      return;
    }
  }

  if (HAS_RAZORPAY && typeof req.body?.razorpay_payment_id === 'string') {
    const rzpOrderId = typeof req.body?.razorpay_order_id === 'string' ? sanitizeHeaderValue(req.body.razorpay_order_id, 80) : '';
    const rzpPaymentId = sanitizeHeaderValue(req.body.razorpay_payment_id, 80);
    const rzpSignature = typeof req.body?.razorpay_signature === 'string' ? sanitizeHeaderValue(req.body.razorpay_signature, 128) : '';

    if (!rzpOrderId || !rzpPaymentId || !rzpSignature || rzpOrderId !== claims.gatewayOrderId) {
      res.status(400).json({ error: 'Missing or mismatched Razorpay payment identifiers.' });
      return;
    }

    const expectedSig = crypto
      .createHmac('sha256', RAZORPAY_KEY_SECRET)
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest('hex');

    const sigBuf = Buffer.from(rzpSignature, 'utf-8');
    const expBuf = Buffer.from(expectedSig, 'utf-8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(400).json({ error: 'Razorpay cryptographic signature verification failed.' });
      return;
    }

    const alreadySentOrderEmail = orderId ? sentPurchaseOrderIds.has(orderId) : false;
    if (orderId) addBoundedSetItem(sentPurchaseOrderIds, orderId, 5000);

    const purchaseWaitEmail = buildCoursePurchaseWaitEmail({
      studentName,
      courseTitle,
      receiptNumber,
      totalInr,
      paymentRef: rzpPaymentId,
      payerUpiId: payerUpiId || 'Online Checkout (Razorpay)',
    });

    const emailRes =
      !alreadySentOrderEmail && studentEmail
        ? await sendAcademyEmail({
            to: studentEmail,
            subject: purchaseWaitEmail.subject,
            text: purchaseWaitEmail.text,
            html: purchaseWaitEmail.html,
            emailType: 'purchase_wait',
          })
        : { sent: alreadySentOrderEmail, reason: alreadySentOrderEmail ? null : 'no_student_email' };

    const isSameAsAdminMailbox =
      studentEmail.toLowerCase() === ADMIN_PAYMENT_NOTIFY_EMAIL.toLowerCase();

    if (!alreadySentOrderEmail && !isSameAsAdminMailbox && (smtpState === 'ready' || HAS_RESEND)) {
      const adminAlert = buildAdminPurchaseAlertEmail({
        studentName,
        studentEmail,
        courseTitle,
        receiptNumber,
        totalInr,
        paymentRef: rzpPaymentId,
        payerUpiId: payerUpiId || 'Online Checkout (Razorpay)',
      });
      await sendAcademyEmail({
        to: ADMIN_PAYMENT_NOTIFY_EMAIL,
        subject: adminAlert.subject,
        text: adminAlert.text,
        html: adminAlert.html,
        emailType: 'admin_payment_alert',
      });
    }

    const proofHash = crypto
      .createHash('sha256')
      .update(rzpPaymentId.toUpperCase())
      .digest('hex');

    res.json({
      verified: true,
      orderStatus: 'pending',
      emailSent: emailRes.sent,
      emailReason: emailRes.reason,
      emailMode: emailRes.sent ? 'gmail_smtp' : 'manual_gmail',
      payerUpiId,
      paymentGateway: 'razorpay',
      orderId: claims.orderId,
      receiptNumber,
      gatewayOrderId: rzpOrderId,
      gatewayPaymentId: rzpPaymentId,
      proofHash,
      verificationSignature: expectedSig,
      courseId: claims.courseId,
      courseTitle,
      subtotalInr: claims.subtotalInr,
      discountInr: claims.discountInr,
      gstInr: claims.gstInr,
      totalInr,
      couponCode: claims.couponCode,
      paymentMethod: claims.paymentMethod,
    });
    return;
  }

  const rawTxRef = typeof req.body?.transactionRef === 'string'
    ? req.body.transactionRef
    : (typeof req.body?.instrumentDetail === 'string' ? req.body.instrumentDetail : '');
  const transactionRef = sanitizeHeaderValue(rawTxRef, 70).replace(/\s+/g, '');

  if (!transactionRef || !/^[a-zA-Z0-9_-]{6,60}$/.test(transactionRef)) {
    res.status(400).json({
      error: 'Please enter a valid UTR / Transaction Reference ID (6–60 alphanumeric characters, hyphens, or underscores).',
    });
    return;
  }

  const gatewayPaymentId = `UTR_${transactionRef.slice(0, 60)}`;
  const proofHash = crypto
    .createHash('sha256')
    .update(gatewayPaymentId.toUpperCase())
    .digest('hex');
  const verificationSignature = crypto
    .createHmac('sha256', HMAC_SECRET)
    .update(`${claims.gatewayOrderId}|${gatewayPaymentId}|${proofHash}|${claims.uid}|${totalInr}`)
    .digest('hex');

  const alreadySentOrderEmail = orderId ? sentPurchaseOrderIds.has(orderId) : false;
  if (orderId) addBoundedSetItem(sentPurchaseOrderIds, orderId, 5000);

  const purchaseWaitEmail = buildCoursePurchaseWaitEmail({
    studentName,
    courseTitle,
    receiptNumber,
    totalInr,
    paymentRef: transactionRef,
    payerUpiId: payerUpiId || 'UPI Transfer',
  });

  const emailRes =
    !alreadySentOrderEmail && studentEmail
      ? await sendAcademyEmail({
          to: studentEmail,
          subject: purchaseWaitEmail.subject,
          text: purchaseWaitEmail.text,
          html: purchaseWaitEmail.html,
          emailType: 'purchase_wait',
        })
      : { sent: alreadySentOrderEmail, reason: alreadySentOrderEmail ? null : 'no_student_email' };

  const isSameAsAdminMailbox =
    studentEmail.toLowerCase() === ADMIN_PAYMENT_NOTIFY_EMAIL.toLowerCase();

  if (!alreadySentOrderEmail && !isSameAsAdminMailbox && (smtpState === 'ready' || HAS_RESEND)) {
    const adminAlert = buildAdminPurchaseAlertEmail({
      studentName,
      studentEmail,
      courseTitle,
      receiptNumber,
      totalInr,
      paymentRef: transactionRef,
      payerUpiId: payerUpiId || 'UPI Transfer',
    });
    await sendAcademyEmail({
      to: ADMIN_PAYMENT_NOTIFY_EMAIL,
      subject: adminAlert.subject,
      text: adminAlert.text,
      html: adminAlert.html,
      emailType: 'admin_payment_alert',
    });
  }

  res.json({
    verified: true,
    orderStatus: 'pending',
    emailSent: emailRes.sent,
    emailReason: emailRes.reason,
    emailMode: emailRes.sent ? 'gmail_smtp' : 'manual_gmail',
    payerUpiId,
    paymentGateway: 'manual_upi',
    orderId: claims.orderId,
    receiptNumber,
    gatewayOrderId: claims.gatewayOrderId,
    gatewayPaymentId,
    proofHash,
    verificationSignature,
    courseId: claims.courseId,
    courseTitle,
    subtotalInr: claims.subtotalInr,
    discountInr: claims.discountInr,
    gstInr: claims.gstInr,
    totalInr,
    couponCode: claims.couponCode,
    paymentMethod: claims.paymentMethod,
  });
}));

app.post('/api/admin/notify-payment', wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: 'Administrator access required.' });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }

  const toEmail = typeof req.body?.toEmail === 'string' ? sanitizeHeaderValue(req.body.toEmail, 120) : '';
  const studentName = typeof req.body?.studentName === 'string' ? sanitizeHeaderValue(req.body.studentName, 80) : 'Student';
  const courseTitle = typeof req.body?.courseTitle === 'string' ? sanitizeHeaderValue(req.body.courseTitle, 120) : 'Course';
  const receiptNumber = typeof req.body?.receiptNumber === 'string' ? sanitizeHeaderValue(req.body.receiptNumber, 40) : '';
  const totalInr = Number(req.body?.totalInr || 0);
  const statusType = req.body?.statusType;

  if (!STRICT_EMAIL_REGEX.test(toEmail)) {
    res.status(400).json({ error: 'Valid student email is required.' });
    return;
  }
  if (!['wait', 'approved', 'rejected'].includes(statusType)) {
    res.status(400).json({ error: 'Invalid notification status type.' });
    return;
  }

  const dedupeKey = `${toEmail.toLowerCase()}:${receiptNumber}:${statusType}`;
  const lastSentAt = recentDecisionEmailCooldown.get(dedupeKey) || 0;
  if (Date.now() - lastSentAt < 15_000) {
    res.json({
      sent: true,
      reason: 'cooldown_recent',
      mode: 'gmail_smtp',
    });
    return;
  }

  const appOrigin = resolveAppOrigin(req);
  const rendered = buildAdminDecisionEmail({
    statusType,
    studentName,
    courseTitle,
    receiptNumber,
    totalInr,
    portalUrl: `${appOrigin}/?view=student`,
  });

  const emailRes = await sendAcademyEmail({
    to: toEmail,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
    emailType: `admin_decision_${statusType}`,
  });
  if (emailRes.sent) {
    setBoundedMapValue(recentDecisionEmailCooldown, dedupeKey, Date.now(), 2000);
  }
  res.json({
    sent: emailRes.sent,
    reason: emailRes.reason,
    mode: emailRes.sent ? 'gmail_smtp' : 'manual_gmail',
  });
}));

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use(
  (
    err: unknown,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const errObj = err as { status?: number; statusCode?: number; type?: string; message?: string };
    const status =
      typeof errObj?.status === 'number'
        ? errObj.status
        : typeof errObj?.statusCode === 'number'
          ? errObj.statusCode
          : 500;
    if (req.path.startsWith('/api')) {
      console.error('[API Error]', status, req.path, errObj?.message || err);
      const msg =
        errObj?.type === 'entity.parse.failed'
          ? 'Invalid JSON request body.'
          : status >= 500
            ? 'Internal server error.'
            : errObj?.message || 'Request could not be processed.';
      res.status(status).json({ error: msg });
      return;
    }
    next(err);
  }
);

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  await ensureSmtpVerifiedOnce();

  if (process.env.NODE_ENV !== 'production') {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = (await import(vitePkg)) as typeof import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`alphorix server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!IS_VERCEL) {
  void startServer();
}

export default app;
