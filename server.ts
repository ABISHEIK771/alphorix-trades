import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import nodemailer from 'nodemailer';
import { BASELINE_PRICING } from './src/data/baselinePricing.ts';

dotenv.config();

interface FirebaseConfigFile {
  projectId: string;
  firestoreDatabaseId?: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig: FirebaseConfigFile = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const HMAC_SECRET =
  process.env.PAYMENT_HMAC_SECRET && process.env.PAYMENT_HMAC_SECRET.length >= 16
    ? process.env.PAYMENT_HMAC_SECRET
    : crypto.randomBytes(32).toString('hex');

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID?.trim() || '';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
const HAS_RAZORPAY = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
const cleanEnvValue = (val?: string) => (val || '').replace(/^["']|["']$/g, '').trim();
const GMAIL_USER = cleanEnvValue(process.env.GMAIL_USER);
const GMAIL_APP_PASSWORD = cleanEnvValue(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, '');
const HAS_GMAIL_CREDENTIALS = Boolean(GMAIL_USER && GMAIL_APP_PASSWORD);
const BOOTSTRAP_ADMIN_EMAIL = 'alphorix.trade@gmail.com';
const ADMIN_EMAILS = ['alphorix.trade@gmail.com'];
const ADMIN_PAYMENT_NOTIFY_EMAIL = 'abisheikkirubakaran@gmail.com';
const VIDEO_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'videos');
const IMAGE_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'images');
const MAX_VIDEO_BYTES = 150 * 1024 * 1024; // 150 MB
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

type SmtpState = 'unconfigured' | 'ready' | 'auth_failed';
let smtpState: SmtpState = HAS_GMAIL_CREDENTIALS ? 'ready' : 'unconfigured';

const gmailTransporter = HAS_GMAIL_CREDENTIALS
  ? nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: GMAIL_USER,
        pass: GMAIL_APP_PASSWORD,
      },
    })
  : null;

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

async function sendAcademyEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ sent: boolean; reason: string | null }> {
  if (!gmailTransporter || !GMAIL_USER || smtpState === 'unconfigured') {
    return { sent: false, reason: 'not_configured' };
  }
  if (smtpState === 'auth_failed') {
    return { sent: false, reason: 'smtp_auth_failed' };
  }
  try {
    await gmailTransporter.sendMail({
      from: `"alphorix" <${GMAIL_USER}>`,
      to: params.to,
      subject: params.subject,
      text: params.text,
    });
    return { sent: true, reason: null };
  } catch (error) {
    if (isSmtpAuthError(error)) {
      smtpState = 'auth_failed';
      console.warn(
        'Gmail SMTP login was rejected (535-5.7.8). Use a 16-character Google App Password in GMAIL_APP_PASSWORD or use the Open Gmail compose fallback.'
      );
      return { sent: false, reason: 'smtp_auth_failed' };
    }
    const msg = error instanceof Error ? error.message : String(error);
    console.warn('Gmail SMTP send skipped:', msg);
    return { sent: false, reason: 'smtp_send_failed' };
  }
}

fs.mkdirSync(VIDEO_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(IMAGE_UPLOAD_DIR, { recursive: true });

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
    const decoded = await adminAuth.verifyIdToken(token);
    return { decoded, token };
  } catch {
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

const app = express();
app.use(express.json({ limit: '64kb' }));

const PUBLIC_VIDEOS_DIR = path.resolve(process.cwd(), 'public', 'videos');
fs.mkdirSync(PUBLIC_VIDEOS_DIR, { recursive: true });

app.use(
  '/videos',
  express.static(PUBLIC_VIDEOS_DIR, {
    dotfiles: 'deny',
    index: false,
    fallthrough: false,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');
    },
  })
);

app.use(
  '/uploads/videos',
  express.static(VIDEO_UPLOAD_DIR, {
    dotfiles: 'deny',
    index: false,
    fallthrough: false,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Accept-Ranges', 'bytes');
    },
  })
);

app.use(
  '/uploads/images',
  express.static(IMAGE_UPLOAD_DIR, {
    dotfiles: 'deny',
    index: false,
    fallthrough: false,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

app.post('/api/admin/upload-image', async (req, res) => {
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
  const writeStream = fs.createWriteStream(targetPath, { flags: 'wx' });

  const cleanupPartial = () => {
    fs.unlink(targetPath, () => {
      // Ignore cleanup errors
    });
  };

  req.on('data', (chunk: Buffer) => {
    if (aborted) return;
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
    if (totalBytes === 0) {
      writeStream.destroy();
      cleanupPartial();
      if (!res.headersSent) {
        res.status(400).json({ error: 'Uploaded image file is empty.' });
      }
      return;
    }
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
});

app.post('/api/admin/upload-video', async (req, res) => {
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
  const writeStream = fs.createWriteStream(targetPath, { flags: 'wx' });

  const cleanupPartial = () => {
    fs.unlink(targetPath, () => {
      // Ignore cleanup errors if file was not created yet
    });
  };

  req.on('data', (chunk: Buffer) => {
    if (aborted) return;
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
    if (totalBytes === 0) {
      writeStream.destroy();
      cleanupPartial();
      if (!res.headersSent) {
        res.status(400).json({ error: 'Uploaded video file is empty.' });
      }
      return;
    }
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
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    gatewayMode: HAS_RAZORPAY ? 'razorpay' : 'manual_upi',
    emailConfigured: smtpState === 'ready',
    emailStatus: smtpState,
  });
});

app.get('/api/payments/config', (_req, res) => {
  res.json({
    mode: HAS_RAZORPAY ? 'razorpay' : 'manual_upi',
    keyId: HAS_RAZORPAY ? RAZORPAY_KEY_ID : null,
    supportedMethods: ['UPI', 'Card', 'NetBanking', 'Wallet'],
    currency: 'INR',
    emailConfigured: smtpState === 'ready',
    emailStatus: smtpState,
    adminEmail: BOOTSTRAP_ADMIN_EMAIL,
  });
});

app.post('/api/payments/validate-coupon', async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required to validate coupons.' });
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
});

app.post('/api/payments/create-order', async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Please sign in before creating an order.' });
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
        res.status(502).json({ error: `Razorpay order creation failed: ${errText}` });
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
});

app.post('/api/payments/verify', async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: 'Authentication required to verify payment.' });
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

  const studentEmail = authResult.decoded.email || '';
  const studentName =
    (typeof req.body?.studentName === 'string' && req.body.studentName.trim()) ||
    (typeof authResult.decoded.name === 'string' && authResult.decoded.name.trim()) ||
    studentEmail.split('@')[0] ||
    'Student';
  const payerUpiId =
    typeof req.body?.payerUpiId === 'string' ? req.body.payerUpiId.trim().slice(0, 100) : '';
  const courseId = String(claims.courseId || '');
  const courseTitle = String(claims.courseTitle || 'Course');
  const receiptNumber = String(claims.receiptNumber || '');
  const totalInr = Number(claims.totalInr || 0);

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
    const rzpOrderId = typeof req.body?.razorpay_order_id === 'string' ? req.body.razorpay_order_id : '';
    const rzpPaymentId = req.body.razorpay_payment_id;
    const rzpSignature = typeof req.body?.razorpay_signature === 'string' ? req.body.razorpay_signature : '';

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

    const emailRes = studentEmail
      ? await sendAcademyEmail({
          to: studentEmail,
          subject: `alphorix · Payment Received, Waiting for Confirmation (${receiptNumber})`,
          text: `Hello ${studentName},\n\nWe received your payment submission for ${courseTitle} (Rs. ${totalInr.toLocaleString('en-IN')}).\nReceipt: ${receiptNumber}\nPayment Ref: ${rzpPaymentId}\n\nPlease wait while the alphorix admin confirms receipt of funds and grants access to your course videos.\n\nInstagram: @alphorix.trades\n`,
        })
      : { sent: false, reason: 'no_student_email' };

    if (smtpState === 'ready') {
      await sendAcademyEmail({
        to: ADMIN_PAYMENT_NOTIFY_EMAIL,
        subject: `New Payment Received · ${studentName} · ${courseTitle} (Rs. ${totalInr.toLocaleString('en-IN')})`,
        text: [
          'New Student Payment Pending Approval on alphorix:',
          '',
          `Name           : ${studentName}`,
          `Student Email  : ${studentEmail}`,
          `UPI ID         : ${payerUpiId || 'Paid via Gateway'}`,
          `Selected Plan  : ${courseTitle}`,
          `Payment Paid   : Rs. ${totalInr.toLocaleString('en-IN')}`,
          `Payment Ref    : ${rzpPaymentId}`,
          `Receipt Number : ${receiptNumber}`,
          '',
          'Open your alphorix Admin Console -> Payments & Settings and click "Approve & Give Video Access" so this student can access the course videos.',
        ].join('\n'),
      });
    }

    res.json({
      verified: true,
      orderStatus: 'pending',
      emailSent: emailRes.sent,
      emailReason: emailRes.reason,
      emailMode: emailRes.sent ? 'gmail_smtp' : 'manual_gmail',
      adminNotifyEmail: ADMIN_PAYMENT_NOTIFY_EMAIL,
      payerUpiId,
      paymentGateway: 'razorpay',
      orderId: claims.orderId,
      receiptNumber,
      gatewayOrderId: rzpOrderId,
      gatewayPaymentId: rzpPaymentId,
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

  const transactionRef = typeof req.body?.transactionRef === 'string'
    ? req.body.transactionRef.trim()
    : (typeof req.body?.instrumentDetail === 'string' ? req.body.instrumentDetail.trim() : '');

  if (!transactionRef || transactionRef.length < 4 || transactionRef.length > 70) {
    res.status(400).json({ error: 'Please enter a valid UTR / Transaction Reference ID (4–70 characters).' });
    return;
  }

  const gatewayPaymentId = `UTR_${transactionRef.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60)}`;
  const verificationSignature = crypto
    .createHmac('sha256', HMAC_SECRET)
    .update(`${claims.gatewayOrderId}|${gatewayPaymentId}|${claims.uid}|${totalInr}`)
    .digest('hex');

  const emailRes = studentEmail
    ? await sendAcademyEmail({
        to: studentEmail,
        subject: `alphorix · Please Wait for Payment Confirmation (${receiptNumber})`,
        text: `Hello ${studentName},\n\nThank you for submitting your payment for "${courseTitle}" (Rs. ${totalInr.toLocaleString('en-IN')}).\nReceipt Number: ${receiptNumber}\nYour UPI ID: ${payerUpiId || 'Not specified'}\nTransaction / UTR Ref: ${transactionRef}\n\nPlease wait for confirmation from the alphorix administrator. Once your transfer is verified, you will be granted full access to the course videos inside My Learning.\n\nInstagram: @alphorix.trades\n`,
      })
    : { sent: false, reason: 'no_student_email' };

  if (smtpState === 'ready') {
    await sendAcademyEmail({
      to: ADMIN_PAYMENT_NOTIFY_EMAIL,
      subject: `New Payment Received · ${studentName} · ${courseTitle} (Rs. ${totalInr.toLocaleString('en-IN')})`,
      text: [
        'New Student Payment Pending Approval on alphorix:',
        '',
        `Name           : ${studentName}`,
        `Student Email  : ${studentEmail}`,
        `UPI ID         : ${payerUpiId || 'Not provided'}`,
        `Selected Plan  : ${courseTitle}`,
        `Payment Paid   : Rs. ${totalInr.toLocaleString('en-IN')}`,
        `UTR / Txn Ref  : ${transactionRef}`,
        `Receipt Number : ${receiptNumber}`,
        '',
        'Open your alphorix Admin Console -> Payments & Settings and click "Approve & Give Video Access" so this student can access the course videos.',
      ].join('\n'),
    });
  }

  res.json({
    verified: true,
    orderStatus: 'pending',
    emailSent: emailRes.sent,
    emailReason: emailRes.reason,
    emailMode: emailRes.sent ? 'gmail_smtp' : 'manual_gmail',
    adminNotifyEmail: ADMIN_PAYMENT_NOTIFY_EMAIL,
    payerUpiId,
    paymentGateway: 'manual_upi',
    orderId: claims.orderId,
    receiptNumber,
    gatewayOrderId: claims.gatewayOrderId,
    gatewayPaymentId,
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
});

app.post('/api/admin/notify-payment', async (req, res) => {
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

  const toEmail = typeof req.body?.toEmail === 'string' ? req.body.toEmail.trim() : '';
  const studentName = typeof req.body?.studentName === 'string' ? req.body.studentName.trim() : 'Student';
  const courseTitle = typeof req.body?.courseTitle === 'string' ? req.body.courseTitle.trim() : 'Course';
  const receiptNumber = typeof req.body?.receiptNumber === 'string' ? req.body.receiptNumber.trim() : '';
  const totalInr = Number(req.body?.totalInr || 0);
  const statusType = req.body?.statusType;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
    res.status(400).json({ error: 'Valid student email is required.' });
    return;
  }
  if (!['wait', 'approved', 'rejected'].includes(statusType)) {
    res.status(400).json({ error: 'Invalid notification status type.' });
    return;
  }

  let subject = '';
  let text = '';
  if (statusType === 'wait') {
    subject = `alphorix · Please Wait for Payment Confirmation (${receiptNumber})`;
    text = `Hello ${studentName},\n\nWe received your enrollment payment request for "${courseTitle}" (Rs. ${totalInr.toLocaleString('en-IN')}, Receipt: ${receiptNumber}).\n\nPlease wait while we confirm receipt of the funds. Once verified, we will grant access to all your course videos.\n\nInstagram: @alphorix.trades\n`;
  } else if (statusType === 'approved') {
    subject = `alphorix · Course Access Granted — ${courseTitle}`;
    text = `Hello ${studentName},\n\nYour payment (Receipt: ${receiptNumber}) has been confirmed! Full access to all uploaded course videos for "${courseTitle}" is now active inside My Learning.\n\nInstagram: @alphorix.trades\n`;
  } else {
    subject = `alphorix · Payment Could Not Be Verified (${receiptNumber})`;
    text = `Hello ${studentName},\n\nWe could not match your payment transfer for "${courseTitle}" (Receipt: ${receiptNumber}). Please reply with your UTR/transaction screenshot or reach out on Instagram @alphorix.trades so we can assist.\n`;
  }

  const emailRes = await sendAcademyEmail({ to: toEmail, subject, text });
  res.json({
    sent: emailRes.sent,
    reason: emailRes.reason,
    mode: emailRes.sent ? 'gmail_smtp' : 'manual_gmail',
  });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (gmailTransporter && smtpState === 'ready') {
    void gmailTransporter.verify().catch((error) => {
      if (isSmtpAuthError(error)) {
        smtpState = 'auth_failed';
        console.warn(
          'Gmail SMTP login was rejected (535-5.7.8). Use a 16-character Google App Password in GMAIL_APP_PASSWORD or use the Open Gmail compose fallback.'
        );
      }
    });
  }

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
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

void startServer();
