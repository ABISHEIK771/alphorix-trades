// @ts-nocheck

// server.ts
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import dotenv from "dotenv";
import express from "express";
import { issueSignedToken } from "@vercel/blob";
import {
  handleUpload,
  handleUploadPresigned
} from "@vercel/blob/client";
import nodemailer from "nodemailer";

// emailTemplates.ts
function escapeEmailHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function sanitizeEmailHeaderText(value, maxLen = 180) {
  return value.replace(/[\r\n\0\u0000-\u001f\u007f]+/g, " ").trim().slice(0, maxLen);
}
function sanitizeEmailUrl(rawUrl) {
  const cleaned = sanitizeEmailHeaderText(rawUrl, 500);
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
  }
  return "https://alphorix-trades.vercel.app/";
}
function formatRupees(amount) {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rs. ${safeAmount.toLocaleString("en-IN")}`;
}
function maskEmailForEmail(value) {
  const clean = sanitizeEmailHeaderText(value, 120);
  const atIndex = clean.indexOf("@");
  if (atIndex <= 0) return clean || "Not provided";
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  if (!domain) return "***";
  return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}
function maskUpiHandle(value) {
  const clean = sanitizeEmailHeaderText(value, 100);
  if (!clean) return "Online Checkout";
  if (clean === "Online Checkout" || clean === "Online Checkout (Razorpay)" || clean === "UPI Transfer") {
    return clean;
  }
  const atIndex = clean.indexOf("@");
  if (atIndex > 0) {
    const handle = clean.slice(0, atIndex);
    const provider = clean.slice(atIndex + 1);
    return `${handle.slice(0, Math.min(2, handle.length))}***@${provider}`;
  }
  if (clean.length <= 4) return "****";
  return `${clean.slice(0, 2)}***${clean.slice(-1)}`;
}
function maskPaymentRef(value) {
  const clean = sanitizeEmailHeaderText(value, 80);
  if (!clean || clean === "Under Review" || clean === "Submitted") {
    return clean || "Submitted";
  }
  const normalized = clean.startsWith("UTR_") ? clean.slice(4) : clean;
  if (normalized.length <= 4) return "****";
  return `****${normalized.slice(-4)}`;
}
function wrapFormalPage(params) {
  const safeLabel = escapeEmailHtml(params.documentLabel);
  const footerLine = params.footerNote ? escapeEmailHtml(params.footerNote) : "alphorix Trading Academy | Official Student Administration | alphorix.trades@gmail.com";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeLabel}</title>
</head>
<body style="margin:0;padding:32px 16px;background-color:#F1F5F9;font-family:Georgia,'Times New Roman',serif;color:#1E293B;font-size:15px;line-height:1.65;">
  <div style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border:1px solid #CBD5E1;border-radius:4px;overflow:hidden;">
    <div style="padding:22px 28px 18px 28px;border-bottom:2px solid #0F172A;background-color:#FFFFFF;">
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:18px;font-weight:700;letter-spacing:0.04em;color:#0F172A;">ALPHORIX TRADING ACADEMY</div>
      <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#475569;margin-top:4px;">${safeLabel}</div>
    </div>
    <div style="padding:28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1E293B;font-size:14.5px;line-height:1.7;">
      ${params.bodyHtml}
    </div>
    <div style="padding:16px 28px;background-color:#F8FAFC;border-top:1px solid #E2E8F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#64748B;">
      ${footerLine}
    </div>
  </div>
</body>
</html>`;
}
function buildWelcomeEmail(params) {
  const rawName = sanitizeEmailHeaderText(params.studentName || "Student", 80) || "Student";
  const safeName = escapeEmailHtml(rawName);
  const safeUrlRaw = sanitizeEmailUrl(params.exploreCoursesUrl);
  const safeExploreUrl = escapeEmailHtml(safeUrlRaw);
  const subject = sanitizeEmailHeaderText(`Account Registration Confirmation - alphorix Trading Academy`);
  const text = [
    "ALPHORIX TRADING ACADEMY",
    "Student Registration Confirmation",
    "",
    `Dear ${rawName},`,
    "",
    `Thank you for registering your student account (${rawName}) with alphorix Trading Academy. Your profile is now active.`,
    "",
    "You may review our structured three-stage trading curriculum at any time using the link below:",
    safeUrlRaw,
    "",
    "Yours sincerely,",
    "Team alphorix",
    "alphorix Trading Academy",
    "alphorix.trades@gmail.com"
  ].join("\n");
  const bodyHtml = `
      <p style="margin:0 0 16px 0;">Dear ${safeName},</p>
      <p style="margin:0 0 16px 0;">This letter confirms that your student account for <strong>${safeName}</strong> has been registered with <strong>alphorix Trading Academy</strong> and is now active.</p>
      <p style="margin:0 0 22px 0;">Whenever you are ready to proceed, you can review our structured curriculum and select your learning stage below:</p>
      <p style="margin:0 0 24px 0;">
        <a href="${safeExploreUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 24px;background-color:#0F172A;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;border-radius:4px;">Explore Courses</a>
      </p>
      <p style="margin:0;color:#334155;">Yours sincerely,<br /><strong>Team alphorix</strong><br />alphorix Trading Academy</p>
  `;
  const html = wrapFormalPage({
    documentLabel: "Student Registration Confirmation",
    bodyHtml
  });
  return { subject, text, html };
}
function buildCoursePurchaseWaitEmail(params) {
  const rawName = sanitizeEmailHeaderText(params.studentName || "Student", 80) || "Student";
  const rawCourse = sanitizeEmailHeaderText(params.courseTitle || "Course", 120) || "Course";
  const rawReceipt = sanitizeEmailHeaderText(params.receiptNumber || "Pending", 40) || "Pending";
  const rawRef = maskPaymentRef(params.paymentRef || "Submitted");
  const rawUpi = maskUpiHandle(params.payerUpiId || "Online Checkout");
  const safeName = escapeEmailHtml(rawName);
  const safeCourse = escapeEmailHtml(rawCourse);
  const safeReceipt = escapeEmailHtml(rawReceipt);
  const safeAmount = escapeEmailHtml(formatRupees(params.totalInr));
  const safeRef = escapeEmailHtml(rawRef);
  const safeUpi = escapeEmailHtml(rawUpi);
  const subject = sanitizeEmailHeaderText(`Enrollment Receipt (${rawReceipt}) - alphorix Trading Academy`);
  const text = [
    "ALPHORIX TRADING ACADEMY",
    "Official Enrollment Receipt & Verification Notice",
    "",
    `Dear ${rawName},`,
    "",
    `We acknowledge receipt of your enrollment request for ${rawCourse}. Your payment submission is currently pending administrator verification.`,
    "",
    "Enrollment Summary:",
    `Student Name      : ${rawName}`,
    `Course Title      : ${rawCourse}`,
    `Amount Paid       : ${formatRupees(params.totalInr)}`,
    `Receipt Number    : ${rawReceipt}`,
    `Payment Reference : ${rawRef}`,
    `Payment Method    : ${rawUpi}`,
    "Current Status    : Waiting for Confirmation",
    "",
    "Upon confirmation by our administration team, course modules will be enabled automatically in your Student Portal under My Learning.",
    "",
    "Yours sincerely,",
    "Team alphorix",
    "alphorix Trading Academy",
    "alphorix.trades@gmail.com"
  ].join("\n");
  const bodyHtml = `
      <p style="margin:0 0 16px 0;">Dear ${safeName},</p>
      <p style="margin:0 0 18px 0;">We acknowledge receipt of your enrollment submission for <strong>${safeCourse}</strong>. Your transaction details have been recorded and are awaiting administrator confirmation.</p>
      <div style="margin:0 0 20px 0;padding:16px 18px;background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:4px;font-size:13.5px;line-height:1.8;color:#0F172A;">
        <div><strong>Student Name:</strong> ${safeName}</div>
        <div><strong>Course Title:</strong> ${safeCourse}</div>
        <div><strong>Amount Submitted:</strong> ${safeAmount}</div>
        <div><strong>Receipt Number:</strong> ${safeReceipt}</div>
        <div><strong>Payment Reference:</strong> ${safeRef}</div>
        <div><strong>UPI / Payment Mode:</strong> ${safeUpi}</div>
        <div><strong>Verification Status:</strong> Waiting for Confirmation</div>
      </div>
      <p style="margin:0 0 20px 0;">Once our administrator confirms the settlement, full lesson access will unlock automatically inside your Student Portal.</p>
      <p style="margin:0;color:#334155;">Yours sincerely,<br /><strong>Team alphorix</strong><br />alphorix Trading Academy</p>
  `;
  const html = wrapFormalPage({
    documentLabel: "Official Enrollment Receipt",
    bodyHtml
  });
  return { subject, text, html };
}
function buildAdminDecisionEmail(params) {
  const rawName = sanitizeEmailHeaderText(params.studentName || "Student", 80) || "Student";
  const rawCourse = sanitizeEmailHeaderText(params.courseTitle || "Course", 120) || "Course";
  const rawReceipt = sanitizeEmailHeaderText(params.receiptNumber || "", 40);
  const safePortalUrlRaw = sanitizeEmailUrl(params.portalUrl);
  const safeName = escapeEmailHtml(rawName);
  const safeCourse = escapeEmailHtml(rawCourse);
  const safeReceipt = escapeEmailHtml(rawReceipt);
  const safeAmount = escapeEmailHtml(formatRupees(params.totalInr));
  const safePortalUrl = escapeEmailHtml(safePortalUrlRaw);
  if (params.statusType === "wait") {
    return buildCoursePurchaseWaitEmail({
      studentName: rawName,
      courseTitle: rawCourse,
      receiptNumber: rawReceipt,
      totalInr: params.totalInr,
      paymentRef: "Under Review"
    });
  }
  if (params.statusType === "approved") {
    const subject2 = sanitizeEmailHeaderText(`Course Access Activated (${rawReceipt}) - alphorix Trading Academy`);
    const text2 = [
      "ALPHORIX TRADING ACADEMY",
      "Official Enrollment Confirmation",
      "",
      `Dear ${rawName},`,
      "",
      `Your payment of ${formatRupees(params.totalInr)} for ${rawCourse} (Receipt ${rawReceipt}) has been verified and approved.`,
      "",
      "All course lessons are now active in your Student Portal:",
      safePortalUrlRaw,
      "",
      "Yours sincerely,",
      "Team alphorix",
      "alphorix Trading Academy",
      "alphorix.trades@gmail.com"
    ].join("\n");
    const bodyHtml2 = `
      <p style="margin:0 0 16px 0;">Dear ${safeName},</p>
      <p style="margin:0 0 18px 0;">This notice confirms that your payment of <strong>${safeAmount}</strong> (Receipt <strong>${safeReceipt}</strong>) has been verified. Full enrollment for <strong>${safeCourse}</strong> is now active in your Student Portal.</p>
      <p style="margin:0 0 24px 0;">
        <a href="${safePortalUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 24px;background-color:#0F172A;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;border-radius:4px;">Open Student Portal</a>
      </p>
      <p style="margin:0;color:#334155;">Yours sincerely,<br /><strong>Team alphorix</strong><br />alphorix Trading Academy</p>
    `;
    const html2 = wrapFormalPage({
      documentLabel: "Course Access Confirmation",
      bodyHtml: bodyHtml2
    });
    return { subject: subject2, text: text2, html: html2 };
  }
  const subject = sanitizeEmailHeaderText(`Payment Verification Required (${rawReceipt}) - alphorix Trading Academy`);
  const text = [
    "ALPHORIX TRADING ACADEMY",
    "Payment Verification Notice",
    "",
    `Dear ${rawName},`,
    "",
    `Our team was unable to match your payment transfer of ${formatRupees(params.totalInr)} for ${rawCourse} (Receipt ${rawReceipt}).`,
    "",
    "Please reply directly to this message or contact @alphorix.trades on Instagram with your payment screenshot and 12-digit UTR reference so we can complete verification.",
    "",
    "Yours sincerely,",
    "Team alphorix",
    "alphorix Trading Academy",
    "alphorix.trades@gmail.com"
  ].join("\n");
  const bodyHtml = `
      <p style="margin:0 0 16px 0;">Dear ${safeName},</p>
      <p style="margin:0 0 18px 0;">Our team could not match the transfer for <strong>${safeCourse}</strong> (${safeAmount}, Receipt <strong>${safeReceipt}</strong>).</p>
      <p style="margin:0 0 20px 0;">Please reply directly to this email or contact <strong>@alphorix.trades</strong> on Instagram with your payment screenshot and transaction reference number so our team can resolve verification promptly.</p>
      <p style="margin:0;color:#334155;">Yours sincerely,<br /><strong>Team alphorix</strong><br />alphorix Trading Academy</p>
  `;
  const html = wrapFormalPage({
    documentLabel: "Payment Verification Notice",
    bodyHtml
  });
  return { subject, text, html };
}
function buildAdminPurchaseAlertEmail(params) {
  const rawName = sanitizeEmailHeaderText(params.studentName || "Student", 80) || "Student";
  const rawEmail = maskEmailForEmail(params.studentEmail || "Not provided");
  const rawCourse = sanitizeEmailHeaderText(params.courseTitle || "Course", 120) || "Course";
  const rawReceipt = sanitizeEmailHeaderText(params.receiptNumber || "", 40);
  const rawRef = maskPaymentRef(params.paymentRef || "");
  const rawUpi = maskUpiHandle(params.payerUpiId || "Online Checkout");
  const safeStudent = escapeEmailHtml(rawName);
  const safeEmail = escapeEmailHtml(rawEmail);
  const safeCourse = escapeEmailHtml(rawCourse);
  const safeReceipt = escapeEmailHtml(rawReceipt);
  const safeAmount = escapeEmailHtml(formatRupees(params.totalInr));
  const safeRef = escapeEmailHtml(rawRef);
  const safeUpi = escapeEmailHtml(rawUpi);
  const subject = sanitizeEmailHeaderText(`New Course Purchase (${rawReceipt}) - ${rawName}`);
  const text = [
    "ALPHORIX TRADING ACADEMY",
    "Administrator Course Purchase Notification",
    "",
    "A student has submitted a course purchase and is awaiting confirmation:",
    "",
    `Student Name      : ${rawName}`,
    `Student Email     : ${rawEmail}`,
    `Course Purchased  : ${rawCourse}`,
    `Amount Paid       : ${formatRupees(params.totalInr)}`,
    `Receipt Number    : ${rawReceipt}`,
    `UPI / Mode        : ${rawUpi}`,
    `UTR / Payment Ref : ${rawRef}`,
    "",
    'Please open the alphorix Admin Console -> Payments & Settings and click "Approve & Give Video Access" once verified.',
    "",
    "alphorix Trading Academy"
  ].join("\n");
  const bodyHtml = `
      <p style="margin:0 0 16px 0;">Hello Administrator,</p>
      <p style="margin:0 0 18px 0;">A student has completed a course purchase submission on <strong>alphorix Trading Academy</strong> and is awaiting confirmation.</p>
      <div style="margin:0 0 20px 0;padding:16px 18px;background-color:#F8FAFC;border:1px solid #CBD5E1;border-radius:4px;font-size:13.5px;line-height:1.8;color:#0F172A;">
        <div><strong>Student Name:</strong> ${safeStudent}</div>
        <div><strong>Student Email:</strong> ${safeEmail}</div>
        <div><strong>Course Purchased:</strong> ${safeCourse}</div>
        <div><strong>Amount Submitted:</strong> ${safeAmount}</div>
        <div><strong>Receipt Number:</strong> ${safeReceipt}</div>
        <div><strong>UPI / Payment Mode:</strong> ${safeUpi}</div>
        <div><strong>UTR / Payment Reference:</strong> ${safeRef}</div>
      </div>
      <p style="margin:0;color:#334155;">Open your Admin Console under <strong>Payments &amp; Settings</strong> to approve and unlock course access for this student.</p>
  `;
  const html = wrapFormalPage({
    documentLabel: "New Course Purchase Notification",
    bodyHtml
  });
  return { subject, text, html };
}

// src/data/baselinePricing.ts
var BASELINE_PRICING = {
  starter: {
    id: "starter",
    title: "Starter",
    priceInr: 299
  },
  "complete-course": {
    id: "complete-course",
    title: "Complete Course",
    priceInr: 499
  },
  mentorship: {
    id: "mentorship",
    title: "Mentorship",
    priceInr: 1999
  }
};

// server.ts
var IS_VERCEL = Boolean(process.env.VERCEL);
if (!IS_VERCEL) {
  dotenv.config();
}
function ensureDirSafe(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  } catch {
  }
}
var DEFAULT_PUBLIC_FIREBASE_CONFIG = {
  projectId: "warm-biplane-cv85f",
  appId: "1:13405239204:web:ed3d3b63ad14e065c3b331",
  firestoreDatabaseId: "ai-studio-daf3be92-9356-4b72-83cd-4ae49e4d6e37"
};
function loadFirebaseConfig() {
  const candidateDirs = [process.cwd()];
  if (typeof __dirname === "string" && __dirname) {
    candidateDirs.push(__dirname);
  }
  for (const dir of candidateDirs) {
    try {
      const candidate = path.resolve(dir, "firebase-applet-config.json");
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, "utf-8"));
        if (parsed && typeof parsed.projectId === "string" && parsed.projectId.trim()) {
          return {
            projectId: parsed.projectId.trim(),
            appId: parsed.appId,
            firestoreDatabaseId: parsed.firestoreDatabaseId
          };
        }
      }
    } catch {
    }
  }
  return DEFAULT_PUBLIC_FIREBASE_CONFIG;
}
var firebaseConfig = loadFirebaseConfig();
var FIREBASE_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
var cachedFirebaseCerts = {};
var cachedFirebaseCertsExpiresAt = 0;
async function getFirebasePublicCerts(forceRefresh = false) {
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
  const certs = await res.json();
  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  cachedFirebaseCerts = certs;
  cachedFirebaseCertsExpiresAt = Date.now() + maxAgeSeconds * 1e3;
  return cachedFirebaseCerts;
}
async function verifyFirebaseIdToken(token) {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid Firebase ID token format.");
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf-8"));
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new Error("Unsupported Firebase ID token algorithm or missing key ID.");
  }
  const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf-8"));
  const nowSec = Math.floor(Date.now() / 1e3);
  const expectedIssuer = `https://securetoken.google.com/${firebaseConfig.projectId}`;
  if (typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 128) {
    throw new Error("Invalid Firebase token subject.");
  }
  if (payload.aud !== firebaseConfig.projectId) {
    throw new Error("Firebase token audience mismatch.");
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error("Firebase token issuer mismatch.");
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    throw new Error("Firebase ID token has expired.");
  }
  if (typeof payload.iat !== "number" || payload.iat > nowSec + 300) {
    throw new Error("Firebase ID token issued-at timestamp is invalid.");
  }
  if (typeof payload.auth_time === "number" && payload.auth_time > nowSec + 300) {
    throw new Error("Firebase ID token auth_time is invalid.");
  }
  let certs = await getFirebasePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getFirebasePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error("Firebase ID token signing key not found.");
  }
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const sigBuf = Buffer.from(signatureB64, "base64url");
  if (!verifier.verify(certPem, sigBuf)) {
    throw new Error("Firebase ID token signature verification failed.");
  }
  return {
    uid: payload.sub,
    email: typeof payload.email === "string" ? payload.email : void 0,
    email_verified: typeof payload.email_verified === "boolean" ? payload.email_verified : void 0,
    name: typeof payload.name === "string" ? payload.name : void 0,
    firebase: payload.firebase
  };
}
var cleanEnvValue = (val) => (val || "").replace(/^["']|["']$/g, "").trim();
var GMAIL_APP_PASSWORD = cleanEnvValue(process.env.GMAIL_APP_PASSWORD).replace(/\s+/g, "");
var RESEND_API_KEY = cleanEnvValue(process.env.RESEND_API_KEY);
var RESEND_FROM_EMAIL = cleanEnvValue(process.env.RESEND_FROM_EMAIL) || "alphorix <onboarding@resend.dev>";
var HAS_RESEND = Boolean(RESEND_API_KEY);
var BLOB_READ_WRITE_TOKEN = cleanEnvValue(process.env.BLOB_READ_WRITE_TOKEN);
var BLOB_STORE_ID = cleanEnvValue(process.env.BLOB_STORE_ID);
var BLOB_WEBHOOK_PUBLIC_KEY = cleanEnvValue(process.env.BLOB_WEBHOOK_PUBLIC_KEY);
var HAS_BLOB_STORAGE = Boolean(BLOB_READ_WRITE_TOKEN || BLOB_STORE_ID);
var fallbackHmacSeed = GMAIL_APP_PASSWORD || RESEND_API_KEY || "";
var HMAC_SECRET = process.env.PAYMENT_HMAC_SECRET && process.env.PAYMENT_HMAC_SECRET.length >= 16 ? process.env.PAYMENT_HMAC_SECRET : fallbackHmacSeed ? crypto.createHmac("sha256", fallbackHmacSeed).update(firebaseConfig.appId || firebaseConfig.projectId).digest("hex") : crypto.randomBytes(32).toString("hex");
var RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID?.trim() || "";
var RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
var HAS_RAZORPAY = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
var AUTOMATION_GMAIL_USER = "alphorix.trades@gmail.com";
var rawEnvGmailUser = cleanEnvValue(process.env.GMAIL_USER);
var activeGmailUser = rawEnvGmailUser && rawEnvGmailUser.toLowerCase() !== "abisheikkirubakaran@gmail.com" ? rawEnvGmailUser : AUTOMATION_GMAIL_USER;
var HAS_GMAIL_CREDENTIALS = Boolean(activeGmailUser && GMAIL_APP_PASSWORD);
var BOOTSTRAP_ADMIN_EMAIL = "alphorix.trade@gmail.com";
var ADMIN_EMAILS = ["alphorix.trade@gmail.com"];
var ADMIN_PAYMENT_NOTIFY_EMAIL = "alphorix.trades@gmail.com";
var WRITABLE_BASE_DIR = IS_VERCEL ? os.tmpdir() : process.cwd();
var VIDEO_UPLOAD_DIR = path.resolve(WRITABLE_BASE_DIR, "uploads", "videos");
var IMAGE_UPLOAD_DIR = path.resolve(WRITABLE_BASE_DIR, "uploads", "images");
var WELCOME_LOG_DIR = path.resolve(WRITABLE_BASE_DIR, "data");
var WELCOME_SENT_FILE = path.resolve(WELCOME_LOG_DIR, "welcome_sent.json");
var MAX_VIDEO_BYTES = 150 * 1024 * 1024;
var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
var smtpState = HAS_GMAIL_CREDENTIALS || HAS_RESEND ? "ready" : "unconfigured";
var smtpLastError = null;
function maskEmailAddress(email) {
  const parts = email.split("@");
  if (parts.length !== 2) return "";
  const local = parts[0];
  const maskedLocal = local.length <= 2 ? `${local[0] || "*"}*` : `${local.slice(0, 2)}***`;
  return `${maskedLocal}@${parts[1]}`;
}
function buildGmailTransporter(user, pass, transportMode = "ssl_465") {
  return nodemailer.createTransport({
    name: "gmail.com",
    host: "smtp.gmail.com",
    port: transportMode === "ssl_465" ? 465 : 587,
    secure: transportMode === "ssl_465",
    ...transportMode === "starttls_587" ? { requireTLS: true } : {},
    connectionTimeout: 8e3,
    greetingTimeout: 8e3,
    socketTimeout: 12e3,
    auth: { user, pass }
  });
}
var activeSmtpTransportMode = "ssl_465";
var gmailTransporter = HAS_GMAIL_CREDENTIALS ? buildGmailTransporter(activeGmailUser, GMAIL_APP_PASSWORD, activeSmtpTransportMode) : null;
async function verifyOrRecoverGmailTransporter() {
  if (!HAS_GMAIL_CREDENTIALS || !gmailTransporter) return;
  const candidates = Array.from(
    new Set(
      [activeGmailUser, AUTOMATION_GMAIL_USER, BOOTSTRAP_ADMIN_EMAIL].map((e) => e.trim()).filter(Boolean)
    )
  );
  const transportModes = activeSmtpTransportMode === "ssl_465" ? ["ssl_465", "starttls_587"] : ["starttls_587", "ssl_465"];
  let lastErr = null;
  for (const mode of transportModes) {
    for (const candidateUser of candidates) {
      try {
        const transporter = candidateUser === activeGmailUser && mode === activeSmtpTransportMode && gmailTransporter ? gmailTransporter : buildGmailTransporter(candidateUser, GMAIL_APP_PASSWORD, mode);
        await transporter.verify();
        activeGmailUser = candidateUser;
        activeSmtpTransportMode = mode;
        gmailTransporter = transporter;
        smtpState = "ready";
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
  const errObj = lastErr && typeof lastErr === "object" ? lastErr : {};
  const rawSummary = `${errObj.code || ""} ${errObj.responseCode || ""} ${errObj.response || errObj.message || ""}`.replace(/\s+/g, " ").trim().slice(0, 180);
  if (isSmtpAuthError(lastErr)) {
    smtpLastError = `Google rejected SMTP login (${rawSummary || "535-5.7.8"}). Make sure Secret GMAIL_USER is alphorix.trades@gmail.com and GMAIL_APP_PASSWORD is the 16-letter App Password from myaccount.google.com/apppasswords.`;
    smtpState = HAS_RESEND ? "ready" : "auth_failed";
    console.warn(
      `Gmail SMTP login rejected for ${candidates.map(maskEmailAddress).join(", ")}: ${rawSummary}`
    );
  } else {
    smtpLastError = rawSummary || "SMTP verification failed";
    console.warn("Gmail SMTP verification warning:", smtpLastError);
  }
}
ensureDirSafe(WELCOME_LOG_DIR);
var sentWelcomeUids = /* @__PURE__ */ new Set();
try {
  if (fs.existsSync(WELCOME_SENT_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(WELCOME_SENT_FILE, "utf-8"));
    if (Array.isArray(parsed)) {
      for (const uid of parsed) {
        if (typeof uid === "string" && uid) sentWelcomeUids.add(uid);
      }
    }
  }
} catch {
}
function addBoundedSetItem(set, value, maxSize = 2e3) {
  if (set.size >= maxSize) {
    const oldest = set.values().next().value;
    if (typeof oldest === "string") set.delete(oldest);
  }
  set.add(value);
}
function setBoundedMapValue(map, key, value, maxSize = 2e3) {
  if (map.size >= maxSize && !map.has(key)) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== void 0) map.delete(oldestKey);
  }
  map.set(key, value);
}
function recordWelcomeSentUid(uid) {
  addBoundedSetItem(sentWelcomeUids, uid, 5e3);
  try {
    fs.writeFileSync(WELCOME_SENT_FILE, JSON.stringify(Array.from(sentWelcomeUids)), "utf-8");
  } catch {
  }
}
var DEFAULT_CANONICAL_APP_ORIGIN = "https://alphorix-trades.vercel.app";
function getAllowedAppHostnames() {
  const allowed = /* @__PURE__ */ new Set([
    "alphorix-trades.vercel.app",
    "localhost",
    "127.0.0.1",
    "[::1]"
  ]);
  for (const raw of [
    process.env.APP_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
  ]) {
    const cleaned = cleanEnvValue(raw);
    if (!cleaned || cleaned === "MY_APP_URL") continue;
    try {
      const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
      const hostname = new URL(normalized).hostname.toLowerCase();
      if (hostname) allowed.add(hostname);
    } catch {
    }
  }
  return allowed;
}
function isAllowedHostHeader(rawHost) {
  const trimmed = rawHost.trim().toLowerCase();
  if (!trimmed || trimmed.length > 200) return false;
  let hostname = trimmed;
  if (trimmed.startsWith("[")) {
    const endBracket = trimmed.indexOf("]");
    hostname = endBracket > 0 ? trimmed.slice(0, endBracket + 1) : trimmed;
  } else {
    hostname = trimmed.replace(/:\d+$/, "");
  }
  if (!hostname) return false;
  const allowedExact = getAllowedAppHostnames();
  if (allowedExact.has(hostname)) return true;
  if (/^alphorix-trades-[a-z0-9-]+\.vercel\.app$/.test(hostname)) return true;
  if (/^[a-z0-9-]+\.([a-z0-9-]+\.)?run\.app$/.test(hostname)) return true;
  return false;
}
function resolveAppOrigin(req) {
  const envUrl = cleanEnvValue(process.env.APP_URL);
  if (envUrl && /^https?:\/\//i.test(envUrl) && envUrl !== "MY_APP_URL") {
    return envUrl.replace(/\/+$/, "");
  }
  const fwdProto = typeof req.headers["x-forwarded-proto"] === "string" ? req.headers["x-forwarded-proto"].split(",")[0].trim() : "";
  const proto = fwdProto === "https" || fwdProto === "http" ? fwdProto : req.protocol || "https";
  const fwdHost = typeof req.headers["x-forwarded-host"] === "string" ? req.headers["x-forwarded-host"].split(",")[0].trim() : "";
  const candidateHost = (fwdHost || req.get("host") || "").replace(/[^a-zA-Z0-9.:\-[\]]/g, "");
  if (candidateHost && isAllowedHostHeader(candidateHost)) {
    return `${proto}://${candidateHost}`;
  }
  return DEFAULT_CANONICAL_APP_ORIGIN;
}
function isSmtpAuthError(error) {
  if (!error || typeof error !== "object") return false;
  const errObj = error;
  const text = `${errObj.message || ""} ${errObj.response || ""}`;
  return errObj.code === "EAUTH" || errObj.responseCode === 535 || text.includes("535-5.7.8") || text.includes("Username and Password not accepted");
}
var recentEmailLogs = [];
var recentWelcomeCooldown = /* @__PURE__ */ new Map();
var welcomeSendCountByUid = /* @__PURE__ */ new Map();
var pendingWelcomeUids = /* @__PURE__ */ new Set();
var sentPurchaseOrderIds = /* @__PURE__ */ new Set();
var recentDecisionEmailCooldown = /* @__PURE__ */ new Map();
function resolveDecodedEmail(decoded) {
  if (typeof decoded.email === "string" && decoded.email.trim()) {
    return decoded.email.trim();
  }
  const idEmails = decoded.firebase?.identities?.email;
  if (Array.isArray(idEmails)) {
    for (const item of idEmails) {
      if (typeof item === "string" && item.trim()) {
        return item.trim();
      }
    }
  }
  return "";
}
async function resolveRegisteredStudentName(params) {
  const fromBody = typeof params.bodyName === "string" ? params.bodyName.trim().slice(0, 80) : "";
  if (fromBody) return fromBody;
  const userFields = await fetchFirestoreDocWithToken("users", params.uid, params.idToken);
  const fromProfile = userFields?.displayName?.stringValue?.trim().slice(0, 80) || "";
  if (fromProfile) return fromProfile;
  const fromToken = typeof params.decodedName === "string" ? params.decodedName.trim().slice(0, 80) : "";
  if (fromToken) return fromToken;
  const emailLocal = (params.fallbackEmail || "").split("@")[0]?.trim() || "";
  return emailLocal || "Student";
}
function pushEmailLog(entry) {
  recentEmailLogs.unshift(entry);
  if (recentEmailLogs.length > 25) {
    recentEmailLogs.length = 25;
  }
}
var STRICT_EMAIL_REGEX = /^[^\s@<>()[\]\\,;:\"]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
function sanitizeHeaderValue(value, maxLen = 200) {
  return value.replace(/[\r\n\0\u0000-\u001f\u007f]+/g, " ").trim().slice(0, maxLen);
}
async function sendAcademyEmail(params) {
  const emailType = params.emailType || "academy_email";
  const cleanTo = sanitizeHeaderValue(params.to, 120);
  const cleanSubject = sanitizeHeaderValue(params.subject, 200) || "alphorix Trading Academy Notice";
  if (!STRICT_EMAIL_REGEX.test(cleanTo)) {
    return { sent: false, reason: "invalid_recipient" };
  }
  const toHint = maskEmailAddress(cleanTo) || "recipient";
  await ensureSmtpVerifiedOnce();
  if (HAS_GMAIL_CREDENTIALS && activeGmailUser && smtpState !== "auth_failed") {
    const attemptSend = async (mode) => {
      const transporter = mode === activeSmtpTransportMode && gmailTransporter ? gmailTransporter : buildGmailTransporter(activeGmailUser, GMAIL_APP_PASSWORD, mode);
      const info = await transporter.sendMail({
        from: `"alphorix Trading Academy" <${activeGmailUser}>`,
        to: cleanTo,
        subject: cleanSubject,
        text: params.text,
        messageId: `<${crypto.randomUUID()}@gmail.com>`,
        ...params.html ? { html: params.html } : {}
      });
      if (mode !== activeSmtpTransportMode) {
        activeSmtpTransportMode = mode;
        gmailTransporter = transporter;
      }
      return info;
    };
    let sendError = null;
    const modesToTry = activeSmtpTransportMode === "ssl_465" ? ["ssl_465", "starttls_587"] : ["starttls_587", "ssl_465"];
    for (const mode of modesToTry) {
      try {
        const info = await attemptSend(mode);
        const acceptedCount = Array.isArray(info.accepted) ? info.accepted.length : 0;
        if (acceptedCount > 0) {
          smtpLastError = null;
          smtpState = "ready";
          pushEmailLog({
            timestamp: (/* @__PURE__ */ new Date()).toISOString(),
            emailType,
            toHint,
            sent: true,
            detail: `Accepted via Gmail SMTP (${mode}: ${String(info.response || "250 OK").slice(0, 50)})`
          });
          console.log(`[Email Sent] ${emailType} -> ${toHint} (${info.messageId || "ok"})`);
          return { sent: true, reason: null };
        }
        pushEmailLog({
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          emailType,
          toHint,
          sent: false,
          detail: `SMTP did not accept recipient (${Array.isArray(info.rejected) ? info.rejected.length : 0} rejected)`
        });
        return { sent: false, reason: "smtp_rejected" };
      } catch (error) {
        sendError = error;
        if (isSmtpAuthError(error)) {
          break;
        }
      }
    }
    if (sendError) {
      if (isSmtpAuthError(sendError)) {
        smtpLastError = "Google SMTP rejected login (535-5.7.8). Ensure GMAIL_USER is alphorix.trades@gmail.com and GMAIL_APP_PASSWORD is its 16-character Google App Password.";
        smtpState = HAS_RESEND ? "ready" : "auth_failed";
        console.warn(`Gmail SMTP login rejected for ${maskEmailAddress(activeGmailUser)} (535-5.7.8).`);
        if (!HAS_RESEND) {
          pushEmailLog({
            timestamp: (/* @__PURE__ */ new Date()).toISOString(),
            emailType,
            toHint,
            sent: false,
            detail: "Gmail SMTP auth failed (535-5.7.8)"
          });
          return { sent: false, reason: "smtp_auth_failed" };
        }
      } else {
        const msg = sendError instanceof Error ? sendError.message : String(sendError);
        smtpLastError = msg.slice(0, 180);
        console.warn("Gmail SMTP send failed:", msg);
        if (!HAS_RESEND) {
          pushEmailLog({
            timestamp: (/* @__PURE__ */ new Date()).toISOString(),
            emailType,
            toHint,
            sent: false,
            detail: msg.slice(0, 100)
          });
          return { sent: false, reason: "smtp_send_failed" };
        }
      }
    }
  }
  if (HAS_RESEND) {
    try {
      const resendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: RESEND_FROM_EMAIL,
          to: [cleanTo],
          subject: cleanSubject,
          text: params.text,
          ...params.html ? { html: params.html } : {}
        })
      });
      if (resendRes.ok) {
        pushEmailLog({
          timestamp: (/* @__PURE__ */ new Date()).toISOString(),
          emailType,
          toHint,
          sent: true,
          detail: "Delivered via Resend API"
        });
        return { sent: true, reason: null };
      }
      const errBody = await resendRes.text();
      console.warn("Resend email API returned error:", errBody);
      pushEmailLog({
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        emailType,
        toHint,
        sent: false,
        detail: `Resend API error (${resendRes.status})`
      });
      return { sent: false, reason: "resend_send_failed" };
    } catch (error) {
      console.warn("Resend email request failed:", error instanceof Error ? error.message : String(error));
      return { sent: false, reason: "resend_send_failed" };
    }
  }
  pushEmailLog({
    timestamp: (/* @__PURE__ */ new Date()).toISOString(),
    emailType,
    toHint,
    sent: false,
    detail: smtpState === "auth_failed" ? "SMTP auth failed" : "Email credentials not configured"
  });
  return {
    sent: false,
    reason: smtpState === "auth_failed" ? "smtp_auth_failed" : "not_configured"
  };
}
ensureDirSafe(VIDEO_UPLOAD_DIR);
ensureDirSafe(IMAGE_UPLOAD_DIR);
var ALLOWED_VIDEO_MIME_EXT = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "video/x-m4v": ".m4v"
};
var ALLOWED_VIDEO_EXTS = /* @__PURE__ */ new Set([".mp4", ".webm", ".mov", ".m4v"]);
var ALLOWED_IMAGE_MIME_EXT = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/webp": ".webp"
};
var ALLOWED_IMAGE_EXTS = /* @__PURE__ */ new Set([".png", ".jpg", ".jpeg", ".webp"]);
function extractNumber(val) {
  if (!val) return null;
  if (typeof val.integerValue === "string") return Number(val.integerValue);
  if (typeof val.doubleValue === "number") return val.doubleValue;
  return null;
}
async function fetchFirestoreDocWithToken(collectionPath, docId, idToken) {
  const dbId = firebaseConfig.firestoreDatabaseId || "(default)";
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(dbId)}/documents/${collectionPath}/${encodeURIComponent(docId)}`;
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${idToken}`
      }
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.fields ?? null;
  } catch {
    return null;
  }
}
async function checkMentorshipSlotAvailability(idToken) {
  const fsFields = await fetchFirestoreDocWithToken("settings", "mentorship", idToken);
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
    totalCapacity
  };
}
async function resolveAuthoritativeCourse(courseId, idToken) {
  if (!/^[a-zA-Z0-9_-]{2,128}$/.test(courseId)) return null;
  const fsFields = await fetchFirestoreDocWithToken("courses", courseId, idToken);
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
async function resolveAuthoritativeCoupon(rawCode, subtotalInr, idToken) {
  const code = (rawCode || "").trim().toUpperCase();
  if (!code) {
    return { valid: false, code: "", discountInr: 0, description: "" };
  }
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) {
    return { valid: false, code, discountInr: 0, description: "Invalid coupon format" };
  }
  let coupon = null;
  const fsFields = await fetchFirestoreDocWithToken("coupons", code, idToken);
  if (fsFields) {
    const discountType = fsFields.discountType?.stringValue;
    const discountValue = extractNumber(fsFields.discountValue);
    const minOrderInr = extractNumber(fsFields.minOrderInr) ?? 0;
    const maxDiscountInr = extractNumber(fsFields.maxDiscountInr) ?? 0;
    const active = fsFields.active?.booleanValue ?? false;
    const description = fsFields.description?.stringValue ?? "";
    if ((discountType === "percent" || discountType === "flat") && discountValue !== null) {
      coupon = {
        code,
        discountType,
        discountValue,
        minOrderInr,
        maxDiscountInr,
        active,
        description
      };
    }
  }
  if (!coupon || !coupon.active) {
    return { valid: false, code, discountInr: 0, description: "Coupon is invalid or inactive" };
  }
  if (subtotalInr < coupon.minOrderInr) {
    return {
      valid: false,
      code,
      discountInr: 0,
      description: `Minimum order of Rs. ${coupon.minOrderInr.toLocaleString("en-IN")} required`
    };
  }
  let discountInr = coupon.discountType === "percent" ? Math.round(subtotalInr * coupon.discountValue / 100) : coupon.discountValue;
  if (coupon.maxDiscountInr > 0) {
    discountInr = Math.min(discountInr, coupon.maxDiscountInr);
  }
  discountInr = Math.min(discountInr, Math.max(0, subtotalInr - 1));
  return {
    valid: true,
    code,
    discountInr,
    description: coupon.description
  };
}
function signPayload(payloadObj) {
  const encoded = Buffer.from(JSON.stringify(payloadObj), "utf-8").toString("base64url");
  const sig = crypto.createHmac("sha256", HMAC_SECRET).update(encoded).digest("hex");
  return `${encoded}.${sig}`;
}
function verifySignedPayload(token) {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac("sha256", HMAC_SECRET).update(encoded).digest("hex");
  const sigBuf = Buffer.from(sig, "utf-8");
  const expBuf = Buffer.from(expected, "utf-8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, "base64url").toString("utf-8"));
  } catch {
    return null;
  }
}
async function verifyBearerUser(req) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return null;
  try {
    const decoded = await verifyFirebaseIdToken(token);
    return { decoded, token };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn("[Auth] Firebase ID token verification failed:", msg.slice(0, 160));
    return null;
  }
}
async function isAdminUser(decoded, _idToken) {
  if (decoded.email_verified !== true) return false;
  const candidateEmails = [];
  if (typeof decoded.email === "string") candidateEmails.push(decoded.email);
  const idEmails = decoded.firebase?.identities?.email;
  if (Array.isArray(idEmails)) {
    for (const item of idEmails) {
      if (typeof item === "string") candidateEmails.push(item);
    }
  }
  return candidateEmails.some((e) => ADMIN_EMAILS.includes(e.trim().toLowerCase()));
}
function resolveSafeVideoExtension(contentTypeHeader, filenameHeader) {
  const mime = contentTypeHeader.split(";")[0].trim().toLowerCase();
  if (mime && ALLOWED_VIDEO_MIME_EXT[mime]) {
    return ALLOWED_VIDEO_MIME_EXT[mime];
  }
  if (!mime || mime === "application/octet-stream") {
    const ext = path.extname(filenameHeader).toLowerCase();
    if (ALLOWED_VIDEO_EXTS.has(ext)) {
      return ext;
    }
  }
  return null;
}
function resolveSafeImageExtension(contentTypeHeader, filenameHeader) {
  const mime = contentTypeHeader.split(";")[0].trim().toLowerCase();
  if (mime && ALLOWED_IMAGE_MIME_EXT[mime]) {
    return ALLOWED_IMAGE_MIME_EXT[mime];
  }
  if (!mime || mime === "application/octet-stream") {
    const ext = path.extname(filenameHeader).toLowerCase();
    if (ALLOWED_IMAGE_EXTS.has(ext)) {
      return ext;
    }
  }
  return null;
}
function hasValidImageMagicBytes(buf, ext) {
  if (buf.length < 12) return false;
  if (ext === ".png") {
    return buf[0] === 137 && buf[1] === 80 && buf[2] === 78 && buf[3] === 71 && buf[4] === 13 && buf[5] === 10 && buf[6] === 26 && buf[7] === 10;
  }
  if (ext === ".jpg" || ext === ".jpeg") {
    return buf[0] === 255 && buf[1] === 216 && buf[2] === 255;
  }
  if (ext === ".webp") {
    return buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  }
  return false;
}
function hasValidVideoMagicBytes(buf, ext) {
  if (buf.length < 12) return false;
  if (ext === ".webm") {
    return buf[0] === 26 && buf[1] === 69 && buf[2] === 223 && buf[3] === 163;
  }
  if (ext === ".mp4" || ext === ".mov" || ext === ".m4v") {
    const boxType = buf.subarray(4, 8).toString("ascii");
    return boxType === "ftyp" || boxType === "moov" || boxType === "mdat" || boxType === "wide";
  }
  return false;
}
function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket?.remoteAddress || "unknown").slice(0, 64);
}
function createSlidingRateLimiter(opts) {
  const store = /* @__PURE__ */ new Map();
  const maxEntries = opts.maxEntries ?? 4e3;
  return function checkLimit(key) {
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
        retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1e3))
      };
    }
    existing.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  };
}
var apiGlobalLimiter = createSlidingRateLimiter({ windowMs: 6e4, maxHits: 120 });
var couponLimiter = createSlidingRateLimiter({ windowMs: 6e4, maxHits: 15 });
var orderCreateLimiter = createSlidingRateLimiter({ windowMs: 6e4, maxHits: 12 });
var orderVerifyLimiter = createSlidingRateLimiter({ windowMs: 6e4, maxHits: 12 });
var welcomeEmailLimiter = createSlidingRateLimiter({ windowMs: 6e5, maxHits: 3 });
var adminApiLimiter = createSlidingRateLimiter({ windowMs: 6e4, maxHits: 45 });
function enforceRateLimit(limiter, key, res) {
  const verdict = limiter(key);
  if (!verdict.allowed) {
    res.setHeader("Retry-After", String(verdict.retryAfterSec));
    res.status(429).json({
      error: `Too many requests. Please wait ${verdict.retryAfterSec} seconds and try again.`
    });
    return false;
  }
  return true;
}
function isAllowedOriginHeader(originHeader) {
  try {
    const parsed = new URL(originHeader);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    return isAllowedHostHeader(parsed.host);
  } catch {
    return false;
  }
}
var app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  const protoHeader = req.headers["x-forwarded-proto"];
  if (req.secure || typeof protoHeader === "string" && protoHeader.split(",")[0].trim() === "https") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  const originHeader = typeof req.headers.origin === "string" ? req.headers.origin.trim() : "";
  if (originHeader) {
    if (!isAllowedOriginHeader(originHeader)) {
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.status(403).json({ error: "Cross-origin API request rejected." });
        return;
      }
    } else {
      res.setHeader("Access-Control-Allow-Origin", originHeader);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Filename");
    }
  }
  if (req.method === "OPTIONS") {
    if (originHeader && !isAllowedOriginHeader(originHeader)) {
      res.status(403).json({ error: "Cross-origin preflight rejected." });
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
app.use(express.json({ limit: "64kb" }));
function wrapAsyncRoute(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
var smtpInitPromise = null;
function ensureSmtpVerifiedOnce() {
  if (!smtpInitPromise) {
    smtpInitPromise = verifyOrRecoverGmailTransporter().catch(() => {
    });
  }
  return smtpInitPromise;
}
var PUBLIC_VIDEOS_DIR = path.resolve(process.cwd(), "public", "videos");
ensureDirSafe(PUBLIC_VIDEOS_DIR);
app.use(
  "/videos",
  express.static(PUBLIC_VIDEOS_DIR, {
    dotfiles: "deny",
    index: false,
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      res.setHeader("Accept-Ranges", "bytes");
    }
  }),
  (_req, res) => {
    res.status(404).json({ error: "Video asset not found." });
  }
);
app.use(
  "/uploads/videos",
  express.static(VIDEO_UPLOAD_DIR, {
    dotfiles: "deny",
    index: false,
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      res.setHeader("Accept-Ranges", "bytes");
    }
  }),
  (_req, res) => {
    res.status(404).json({ error: "Uploaded video not found." });
  }
);
app.use(
  "/uploads/images",
  express.static(IMAGE_UPLOAD_DIR, {
    dotfiles: "deny",
    index: false,
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    }
  }),
  (_req, res) => {
    res.status(404).json({ error: "Uploaded QR image not found." });
  }
);
app.get("/api/admin/upload-config", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: "Administrator verification required." });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }
  const blobMode = BLOB_STORE_ID ? "presigned_oidc" : BLOB_READ_WRITE_TOKEN ? "client_token" : "none";
  res.json({
    isVercel: IS_VERCEL,
    hasBlobStorage: HAS_BLOB_STORAGE,
    blobMode,
    maxVideoBytes: MAX_VIDEO_BYTES,
    maxImageBytes: MAX_IMAGE_BYTES,
    maxDirectServerBytes: IS_VERCEL ? 4 * 1024 * 1024 : MAX_VIDEO_BYTES
  });
}));
app.post("/api/admin/blob-upload", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Authentication required to upload media." });
    return;
  }
  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: "Administrator verification required to upload media." });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }
  if (!HAS_BLOB_STORAGE) {
    res.status(503).json({
      error: "Cloud Blob Storage is not connected yet. Connect a Vercel Blob Store first."
    });
    return;
  }
  const rawBody = req.body;
  if (!rawBody || rawBody.type !== "blob.generate-presigned-url" && rawBody.type !== "blob.generate-client-token" || !rawBody.payload?.pathname) {
    res.status(400).json({ error: "Invalid cloud upload token request." });
    return;
  }
  const validateBlobPath = (pathname) => {
    const cleanPath = String(pathname || "").trim();
    const isVideoPath = /^lesson-videos\/vid_[a-zA-Z0-9._-]{3,90}\.(mp4|webm|mov|m4v)$/i.test(cleanPath);
    const isImagePath = /^qr-images\/qr_[a-zA-Z0-9._-]{3,90}\.(png|jpe?g|webp)$/i.test(cleanPath);
    if (!isVideoPath && !isImagePath) {
      throw new Error("Unsupported upload pathname or media format.");
    }
    return {
      cleanPath,
      allowedContentTypes: isVideoPath ? ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v", "application/octet-stream"] : ["image/png", "image/jpeg", "image/webp"],
      maximumSizeInBytes: isVideoPath ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES
    };
  };
  try {
    if (rawBody.type === "blob.generate-presigned-url") {
      const headerOidcRaw = req.headers["x-vercel-oidc-token"];
      const headerOidc = typeof headerOidcRaw === "string" && headerOidcRaw.trim() ? headerOidcRaw.trim() : void 0;
      const envOidc = cleanEnvValue(process.env.VERCEL_OIDC_TOKEN) || void 0;
      const oidcToken = headerOidc || envOidc;
      const jsonResponse = await handleUploadPresigned({
        request: req,
        body: rawBody,
        webhookPublicKey: BLOB_WEBHOOK_PUBLIC_KEY || "presign_token_issuance_only",
        getSignedToken: async (pathname) => {
          const validated = validateBlobPath(pathname);
          const validUntil = Date.now() + 15 * 60 * 1e3;
          const signedToken = await issueSignedToken({
            pathname: validated.cleanPath,
            operations: ["put"],
            validUntil,
            allowedContentTypes: validated.allowedContentTypes,
            maximumSizeInBytes: validated.maximumSizeInBytes,
            ...BLOB_STORE_ID ? { storeId: BLOB_STORE_ID } : {},
            ...oidcToken ? { oidcToken } : {},
            ...!oidcToken && BLOB_READ_WRITE_TOKEN ? { token: BLOB_READ_WRITE_TOKEN } : {}
          });
          return {
            token: signedToken,
            urlOptions: {
              validUntil,
              allowedContentTypes: validated.allowedContentTypes,
              maximumSizeInBytes: validated.maximumSizeInBytes,
              addRandomSuffix: true,
              allowOverwrite: false
            }
          };
        }
      });
      res.json(jsonResponse);
      return;
    }
    if (rawBody.type === "blob.generate-client-token") {
      if (!BLOB_READ_WRITE_TOKEN) {
        res.status(400).json({ error: "Use presigned OIDC upload for this store." });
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
            validUntil: Date.now() + 15 * 60 * 1e3
          };
        }
      });
      res.json(jsonResponse);
      return;
    }
    res.status(400).json({ error: "Unsupported upload event type." });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unable to authorize cloud media upload.";
    res.status(400).json({ error: message });
  }
}));
app.post("/api/admin/upload-image", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Authentication required to upload QR image." });
    return;
  }
  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: "Administrator verification required to upload QR image." });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }
  const contentTypeHeader = typeof req.headers["content-type"] === "string" ? req.headers["content-type"] : "";
  const filenameHeader = typeof req.headers["x-filename"] === "string" ? req.headers["x-filename"] : "";
  const ext = resolveSafeImageExtension(contentTypeHeader, filenameHeader);
  if (!ext) {
    res.status(400).json({ error: "Unsupported image format. Upload a PNG, JPG, or WebP QR code image." });
    return;
  }
  const contentLength = Number(req.headers["content-length"] || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_IMAGE_BYTES) {
    res.status(413).json({ error: "QR image exceeds the 5 MB upload limit." });
    return;
  }
  const safeFilename = `qr_${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`;
  const targetPath = path.resolve(IMAGE_UPLOAD_DIR, safeFilename);
  if (!targetPath.startsWith(IMAGE_UPLOAD_DIR + path.sep)) {
    res.status(400).json({ error: "Invalid image destination path." });
    return;
  }
  let totalBytes = 0;
  let aborted = false;
  let completed = false;
  let magicChecked = false;
  let headBuffer = Buffer.alloc(0);
  const writeStream = fs.createWriteStream(targetPath, { flags: "wx" });
  const cleanupPartial = () => {
    fs.unlink(targetPath, () => {
    });
  };
  req.on("data", (chunk) => {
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
            res.status(400).json({ error: "Invalid image file signature. Only PNG, JPG, or WebP files are accepted." });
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
        res.status(413).json({ error: "QR image exceeds the 5 MB upload limit." });
      }
      return;
    }
    if (!writeStream.write(chunk)) {
      req.pause();
      writeStream.once("drain", () => {
        if (!aborted) req.resume();
      });
    }
  });
  req.on("aborted", () => {
    aborted = true;
    writeStream.destroy();
    cleanupPartial();
  });
  req.on("close", () => {
    if (!completed && !aborted) {
      aborted = true;
      writeStream.destroy();
      cleanupPartial();
    }
  });
  req.on("error", () => {
    aborted = true;
    writeStream.destroy();
    cleanupPartial();
    if (!res.headersSent) {
      res.status(500).json({ error: "QR image upload stream failed." });
    }
  });
  writeStream.on("error", () => {
    aborted = true;
    cleanupPartial();
    if (!res.headersSent) {
      res.status(500).json({ error: "Unable to save QR image on server." });
    }
  });
  req.on("end", () => {
    if (aborted) return;
    if (totalBytes === 0 || !magicChecked && !hasValidImageMagicBytes(headBuffer, ext)) {
      aborted = true;
      writeStream.destroy();
      cleanupPartial();
      if (!res.headersSent) {
        res.status(400).json({ error: "Uploaded image file is empty or invalid." });
      }
      return;
    }
    completed = true;
    writeStream.end(() => {
      if (!aborted && !res.headersSent) {
        res.json({
          url: `/uploads/images/${safeFilename}`,
          filename: safeFilename,
          sizeBytes: totalBytes
        });
      }
    });
  });
}));
app.post("/api/admin/upload-video", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Authentication required to upload course videos." });
    return;
  }
  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: "Administrator verification required to upload videos." });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }
  const contentTypeHeader = typeof req.headers["content-type"] === "string" ? req.headers["content-type"] : "";
  const filenameHeader = typeof req.headers["x-filename"] === "string" ? req.headers["x-filename"] : "";
  const ext = resolveSafeVideoExtension(contentTypeHeader, filenameHeader);
  if (!ext) {
    res.status(400).json({ error: "Unsupported video format. Please upload an MP4, WebM, or MOV file." });
    return;
  }
  const contentLength = Number(req.headers["content-length"] || 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_VIDEO_BYTES) {
    res.status(413).json({ error: "Video file exceeds the 150 MB upload limit." });
    return;
  }
  const safeFilename = `vid_${Date.now()}_${crypto.randomBytes(6).toString("hex")}${ext}`;
  const targetPath = path.resolve(VIDEO_UPLOAD_DIR, safeFilename);
  if (!targetPath.startsWith(VIDEO_UPLOAD_DIR + path.sep)) {
    res.status(400).json({ error: "Invalid upload destination path." });
    return;
  }
  let totalBytes = 0;
  let aborted = false;
  let completed = false;
  let magicChecked = false;
  let headBuffer = Buffer.alloc(0);
  const writeStream = fs.createWriteStream(targetPath, { flags: "wx" });
  const cleanupPartial = () => {
    fs.unlink(targetPath, () => {
    });
  };
  req.on("data", (chunk) => {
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
            res.status(400).json({ error: "Invalid video file signature. Only MP4, WebM, or MOV files are accepted." });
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
        res.status(413).json({ error: "Video file exceeds the 150 MB upload limit." });
      }
      return;
    }
    if (!writeStream.write(chunk)) {
      req.pause();
      writeStream.once("drain", () => {
        if (!aborted) req.resume();
      });
    }
  });
  req.on("aborted", () => {
    aborted = true;
    writeStream.destroy();
    cleanupPartial();
  });
  req.on("close", () => {
    if (!completed && !aborted) {
      aborted = true;
      writeStream.destroy();
      cleanupPartial();
    }
  });
  req.on("error", () => {
    aborted = true;
    writeStream.destroy();
    cleanupPartial();
    if (!res.headersSent) {
      res.status(500).json({ error: "Video upload stream failed." });
    }
  });
  writeStream.on("error", () => {
    aborted = true;
    cleanupPartial();
    if (!res.headersSent) {
      res.status(500).json({ error: "Unable to save video file on server." });
    }
  });
  req.on("end", () => {
    if (aborted) return;
    if (totalBytes === 0 || !magicChecked && !hasValidVideoMagicBytes(headBuffer, ext)) {
      aborted = true;
      writeStream.destroy();
      cleanupPartial();
      if (!res.headersSent) {
        res.status(400).json({ error: "Uploaded video file is empty or invalid." });
      }
      return;
    }
    completed = true;
    writeStream.end(() => {
      if (!aborted && !res.headersSent) {
        res.json({
          url: `/uploads/videos/${safeFilename}`,
          filename: safeFilename,
          sizeBytes: totalBytes
        });
      }
    });
  });
}));
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    gatewayMode: HAS_RAZORPAY ? "razorpay" : "manual_upi",
    emailConfigured: smtpState === "ready" || HAS_RESEND,
    emailStatus: HAS_RESEND && smtpState === "auth_failed" ? "ready" : smtpState
  });
});
app.get("/api/payments/config", (_req, res) => {
  const effectiveStatus = HAS_RESEND && smtpState === "auth_failed" ? "ready" : smtpState;
  res.json({
    mode: HAS_RAZORPAY ? "razorpay" : "manual_upi",
    keyId: HAS_RAZORPAY ? RAZORPAY_KEY_ID : null,
    supportedMethods: ["UPI", "Card", "NetBanking", "Wallet"],
    currency: "INR",
    emailConfigured: effectiveStatus === "ready",
    emailStatus: effectiveStatus
  });
});
app.get("/api/admin/email-diagnostics", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: "Administrator access required." });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }
  await ensureSmtpVerifiedOnce();
  const effectiveStatus = HAS_RESEND && smtpState === "auth_failed" ? "ready" : smtpState;
  res.json({
    emailStatus: effectiveStatus,
    hasGmailUser: Boolean(activeGmailUser),
    gmailUserHint: activeGmailUser ? maskEmailAddress(activeGmailUser) : "",
    gmailPassLength: GMAIL_APP_PASSWORD.length,
    hasResend: HAS_RESEND,
    lastError: smtpLastError,
    welcomeSentCount: sentWelcomeUids.size,
    recentLogs: recentEmailLogs.slice(0, 10)
  });
}));
app.post("/api/admin/test-email", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: "Administrator access required." });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }
  const rawTo = typeof req.body?.toEmail === "string" ? sanitizeHeaderValue(req.body.toEmail, 120) : "";
  const toEmail = rawTo || ADMIN_PAYMENT_NOTIFY_EMAIL;
  if (!STRICT_EMAIL_REGEX.test(toEmail)) {
    res.status(400).json({ error: "Please enter a valid recipient email address." });
    return;
  }
  if (HAS_GMAIL_CREDENTIALS && smtpState === "auth_failed") {
    await verifyOrRecoverGmailTransporter();
  }
  const appOrigin = resolveAppOrigin(req);
  const rendered = buildWelcomeEmail({
    studentName: "Student",
    exploreCoursesUrl: `${appOrigin}/?view=stages`
  });
  const emailRes = await sendAcademyEmail({
    to: toEmail,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
    emailType: "admin_test"
  });
  const effectiveStatus = HAS_RESEND && smtpState === "auth_failed" ? "ready" : smtpState;
  res.json({
    sent: emailRes.sent,
    reason: emailRes.reason,
    detail: emailRes.sent ? `Test Welcome email delivered to ${toEmail}.` : smtpLastError || "Email credentials are not configured or valid yet.",
    emailStatus: effectiveStatus
  });
}));
app.post("/api/email/welcome", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Authentication required to send welcome email." });
    return;
  }
  const uid = authResult.decoded.uid;
  const studentEmail = sanitizeHeaderValue(resolveDecodedEmail(authResult.decoded), 120);
  if (!studentEmail || !STRICT_EMAIL_REGEX.test(studentEmail)) {
    res.json({ sent: false, alreadySent: false, reason: "no_student_email" });
    return;
  }
  if (ADMIN_EMAILS.includes(studentEmail.toLowerCase())) {
    res.json({ sent: false, alreadySent: false, reason: "admin_skipped" });
    return;
  }
  if (!enforceRateLimit(welcomeEmailLimiter, `welcome:${uid}`, res)) {
    return;
  }
  if (pendingWelcomeUids.has(uid)) {
    res.json({ sent: false, alreadySent: true, reason: "in_flight" });
    return;
  }
  const isExplicitSignup = req.body?.isExplicitSignup === true;
  const lastCooldown = recentWelcomeCooldown.get(uid) || 0;
  if (Date.now() - lastCooldown < 6e4) {
    res.json({ sent: false, alreadySent: true, reason: "cooldown_recent" });
    return;
  }
  const priorCount = welcomeSendCountByUid.get(uid) || 0;
  if (sentWelcomeUids.has(uid) && (!isExplicitSignup || priorCount >= 2)) {
    res.json({ sent: false, alreadySent: true, reason: "already_sent" });
    return;
  }
  pendingWelcomeUids.add(uid);
  try {
    const studentName = await resolveRegisteredStudentName({
      uid,
      idToken: authResult.token,
      bodyName: req.body?.studentName,
      decodedName: authResult.decoded.name,
      fallbackEmail: studentEmail
    });
    const appOrigin = resolveAppOrigin(req);
    const rendered = buildWelcomeEmail({
      studentName,
      exploreCoursesUrl: `${appOrigin}/?view=stages`
    });
    const emailRes = await sendAcademyEmail({
      to: studentEmail,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
      emailType: "welcome_signup"
    });
    if (emailRes.sent) {
      setBoundedMapValue(recentWelcomeCooldown, uid, Date.now(), 5e3);
      setBoundedMapValue(welcomeSendCountByUid, uid, priorCount + 1, 5e3);
      recordWelcomeSentUid(uid);
    }
    res.json({
      sent: emailRes.sent,
      alreadySent: false,
      reason: emailRes.reason,
      recipientHint: maskEmailAddress(studentEmail)
    });
  } finally {
    pendingWelcomeUids.delete(uid);
  }
}));
app.post("/api/payments/validate-coupon", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Authentication required to validate coupons." });
    return;
  }
  if (!enforceRateLimit(couponLimiter, `coupon:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }
  const courseId = typeof req.body?.courseId === "string" ? req.body.courseId : "";
  const couponCode = typeof req.body?.couponCode === "string" ? req.body.couponCode : "";
  const course = await resolveAuthoritativeCourse(courseId, authResult.token);
  if (!course) {
    res.status(404).json({ error: "Course not found." });
    return;
  }
  const couponEval = await resolveAuthoritativeCoupon(couponCode, course.priceInr, authResult.token);
  const totalInr = Math.max(0, course.priceInr - couponEval.discountInr);
  const gstInr = 0;
  res.json({
    ...couponEval,
    subtotalInr: course.priceInr,
    gstInr,
    totalInr
  });
}));
app.post("/api/payments/create-order", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Please sign in before creating an order." });
    return;
  }
  if (!enforceRateLimit(orderCreateLimiter, `order:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }
  const courseId = typeof req.body?.courseId === "string" ? req.body.courseId : "";
  const couponCode = typeof req.body?.couponCode === "string" ? req.body.couponCode : "";
  const paymentMethod = req.body?.paymentMethod;
  if (!["UPI", "Card", "NetBanking", "Wallet"].includes(paymentMethod)) {
    res.status(400).json({ error: "Unsupported payment method selected." });
    return;
  }
  const course = await resolveAuthoritativeCourse(courseId, authResult.token);
  if (!course) {
    res.status(404).json({ error: "Course not found in catalog." });
    return;
  }
  if (course.id === "mentorship") {
    const slotStatus = await checkMentorshipSlotAvailability(authResult.token);
    if (!slotStatus.open) {
      res.status(409).json({
        error: `Mentorship Batch ${slotStatus.batchNumber} (${slotStatus.totalCapacity} slots) is full and closed. Please wait for the admin to launch the next 10 slots.`
      });
      return;
    }
  }
  const couponEval = await resolveAuthoritativeCoupon(couponCode, course.priceInr, authResult.token);
  const subtotalInr = course.priceInr;
  const discountInr = couponEval.valid ? couponEval.discountInr : 0;
  const totalInr = Math.max(1, subtotalInr - discountInr);
  const gstInr = 0;
  const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
  const orderId = `ORD_${Date.now()}_${suffix}`;
  const receiptNumber = `ALP-${(/* @__PURE__ */ new Date()).getFullYear()}-${suffix}`;
  if (HAS_RAZORPAY) {
    try {
      const credentials = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          amount: totalInr * 100,
          currency: "INR",
          receipt: receiptNumber,
          notes: {
            orderId,
            courseId: course.id,
            userId: authResult.decoded.uid
          }
        })
      });
      if (!rzpRes.ok) {
        const errText = await rzpRes.text();
        console.warn("[Razorpay] Order creation error:", rzpRes.status, errText.slice(0, 300));
        res.status(502).json({ error: "Payment gateway could not create order. Please try again." });
        return;
      }
      const rzpData = await rzpRes.json();
      const orderToken2 = signPayload({
        uid: authResult.decoded.uid,
        orderId,
        receiptNumber,
        courseId: course.id,
        courseTitle: course.title,
        subtotalInr,
        discountInr,
        gstInr,
        totalInr,
        couponCode: couponEval.valid ? couponEval.code : "",
        paymentMethod,
        gatewayOrderId: rzpData.id,
        exp: Date.now() + 30 * 60 * 1e3
      });
      res.json({
        mode: "razorpay",
        keyId: RAZORPAY_KEY_ID,
        orderId,
        receiptNumber,
        gatewayOrderId: rzpData.id,
        amountPaise: rzpData.amount,
        currency: "INR",
        courseId: course.id,
        courseTitle: course.title,
        subtotalInr,
        discountInr,
        gstInr,
        totalInr,
        couponCode: couponEval.valid ? couponEval.code : "",
        orderToken: orderToken2
      });
      return;
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : "Unable to reach Razorpay Orders API."
      });
      return;
    }
  }
  const gatewayOrderId = `order_req_${crypto.randomBytes(6).toString("hex")}`;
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
    couponCode: couponEval.valid ? couponEval.code : "",
    paymentMethod,
    gatewayOrderId,
    exp: Date.now() + 30 * 60 * 1e3
  });
  res.json({
    mode: "manual_upi",
    keyId: null,
    orderId,
    receiptNumber,
    gatewayOrderId,
    amountPaise: totalInr * 100,
    currency: "INR",
    courseId: course.id,
    courseTitle: course.title,
    subtotalInr,
    discountInr,
    gstInr,
    totalInr,
    couponCode: couponEval.valid ? couponEval.code : "",
    orderToken
  });
}));
app.post("/api/payments/verify", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Authentication required to verify payment." });
    return;
  }
  if (!enforceRateLimit(orderVerifyLimiter, `verify:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }
  const orderToken = typeof req.body?.orderToken === "string" ? req.body.orderToken : "";
  const claims = verifySignedPayload(orderToken);
  if (!claims) {
    res.status(400).json({ error: "Invalid or tampered order verification token." });
    return;
  }
  if (claims.uid !== authResult.decoded.uid) {
    res.status(403).json({ error: "Order ownership mismatch." });
    return;
  }
  if (typeof claims.exp !== "number" || Date.now() > claims.exp) {
    res.status(400).json({ error: "Checkout session expired. Please initiate a fresh order." });
    return;
  }
  const bodyStudentEmail = typeof req.body?.studentEmail === "string" && STRICT_EMAIL_REGEX.test(sanitizeHeaderValue(req.body.studentEmail, 120)) ? sanitizeHeaderValue(req.body.studentEmail, 120) : "";
  const studentEmail = sanitizeHeaderValue(resolveDecodedEmail(authResult.decoded), 120) || bodyStudentEmail;
  const studentName = sanitizeHeaderValue(
    await resolveRegisteredStudentName({
      uid: authResult.decoded.uid,
      idToken: authResult.token,
      bodyName: req.body?.studentName,
      decodedName: authResult.decoded.name,
      fallbackEmail: studentEmail
    }),
    80
  );
  const payerUpiId = typeof req.body?.payerUpiId === "string" ? sanitizeHeaderValue(req.body.payerUpiId, 100) : "";
  if (payerUpiId) {
    if (payerUpiId.includes("@")) {
      if (!/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(payerUpiId)) {
        res.status(400).json({ error: "Please enter a valid UPI ID (e.g. yourname@okaxis) or sender name." });
        return;
      }
    } else if (!/^[a-zA-Z0-9 ._-]{2,80}$/.test(payerUpiId)) {
      res.status(400).json({ error: "Please enter a valid UPI ID or sender name." });
      return;
    }
  }
  const orderId = sanitizeHeaderValue(String(claims.orderId || ""), 128);
  const courseId = sanitizeHeaderValue(String(claims.courseId || ""), 128);
  const courseTitle = sanitizeHeaderValue(String(claims.courseTitle || "Course"), 120);
  const receiptNumber = sanitizeHeaderValue(String(claims.receiptNumber || ""), 40);
  const totalInr = Number(claims.totalInr || 0);
  if (!/^[a-zA-Z0-9_-]{2,128}$/.test(courseId) || !Number.isFinite(totalInr) || totalInr < 1) {
    res.status(400).json({ error: "Invalid payment order payload." });
    return;
  }
  if (courseId === "mentorship") {
    const slotStatus = await checkMentorshipSlotAvailability(authResult.token);
    if (!slotStatus.open) {
      res.status(409).json({
        error: `Mentorship Batch ${slotStatus.batchNumber} (${slotStatus.totalCapacity} slots) is now full and closed. Please wait for the admin to open the next 10 slots.`
      });
      return;
    }
  }
  if (HAS_RAZORPAY && typeof req.body?.razorpay_payment_id === "string") {
    const rzpOrderId = typeof req.body?.razorpay_order_id === "string" ? sanitizeHeaderValue(req.body.razorpay_order_id, 80) : "";
    const rzpPaymentId = sanitizeHeaderValue(req.body.razorpay_payment_id, 80);
    const rzpSignature = typeof req.body?.razorpay_signature === "string" ? sanitizeHeaderValue(req.body.razorpay_signature, 128) : "";
    if (!rzpOrderId || !rzpPaymentId || !rzpSignature || rzpOrderId !== claims.gatewayOrderId) {
      res.status(400).json({ error: "Missing or mismatched Razorpay payment identifiers." });
      return;
    }
    const expectedSig = crypto.createHmac("sha256", RAZORPAY_KEY_SECRET).update(`${rzpOrderId}|${rzpPaymentId}`).digest("hex");
    const sigBuf = Buffer.from(rzpSignature, "utf-8");
    const expBuf = Buffer.from(expectedSig, "utf-8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(400).json({ error: "Razorpay cryptographic signature verification failed." });
      return;
    }
    const alreadySentOrderEmail2 = orderId ? sentPurchaseOrderIds.has(orderId) : false;
    if (orderId) addBoundedSetItem(sentPurchaseOrderIds, orderId, 5e3);
    const purchaseWaitEmail2 = buildCoursePurchaseWaitEmail({
      studentName,
      courseTitle,
      receiptNumber,
      totalInr,
      paymentRef: rzpPaymentId,
      payerUpiId: payerUpiId || "Online Checkout (Razorpay)"
    });
    const emailRes2 = !alreadySentOrderEmail2 && studentEmail ? await sendAcademyEmail({
      to: studentEmail,
      subject: purchaseWaitEmail2.subject,
      text: purchaseWaitEmail2.text,
      html: purchaseWaitEmail2.html,
      emailType: "purchase_wait"
    }) : { sent: alreadySentOrderEmail2, reason: alreadySentOrderEmail2 ? null : "no_student_email" };
    const isSameAsAdminMailbox2 = studentEmail.toLowerCase() === ADMIN_PAYMENT_NOTIFY_EMAIL.toLowerCase();
    if (!alreadySentOrderEmail2 && !isSameAsAdminMailbox2 && (smtpState === "ready" || HAS_RESEND)) {
      const adminAlert = buildAdminPurchaseAlertEmail({
        studentName,
        studentEmail,
        courseTitle,
        receiptNumber,
        totalInr,
        paymentRef: rzpPaymentId,
        payerUpiId: payerUpiId || "Online Checkout (Razorpay)"
      });
      await sendAcademyEmail({
        to: ADMIN_PAYMENT_NOTIFY_EMAIL,
        subject: adminAlert.subject,
        text: adminAlert.text,
        html: adminAlert.html,
        emailType: "admin_payment_alert"
      });
    }
    const proofHash2 = crypto.createHash("sha256").update(rzpPaymentId.toUpperCase()).digest("hex");
    res.json({
      verified: true,
      orderStatus: "pending",
      emailSent: emailRes2.sent,
      emailReason: emailRes2.reason,
      emailMode: emailRes2.sent ? "gmail_smtp" : "manual_gmail",
      payerUpiId,
      paymentGateway: "razorpay",
      orderId: claims.orderId,
      receiptNumber,
      gatewayOrderId: rzpOrderId,
      gatewayPaymentId: rzpPaymentId,
      proofHash: proofHash2,
      verificationSignature: expectedSig,
      courseId: claims.courseId,
      courseTitle,
      subtotalInr: claims.subtotalInr,
      discountInr: claims.discountInr,
      gstInr: claims.gstInr,
      totalInr,
      couponCode: claims.couponCode,
      paymentMethod: claims.paymentMethod
    });
    return;
  }
  const rawTxRef = typeof req.body?.transactionRef === "string" ? req.body.transactionRef : typeof req.body?.instrumentDetail === "string" ? req.body.instrumentDetail : "";
  const transactionRef = sanitizeHeaderValue(rawTxRef, 70).replace(/\s+/g, "");
  if (!transactionRef || !/^[a-zA-Z0-9_-]{6,60}$/.test(transactionRef)) {
    res.status(400).json({
      error: "Please enter a valid UTR / Transaction Reference ID (6\u201360 alphanumeric characters, hyphens, or underscores)."
    });
    return;
  }
  const gatewayPaymentId = `UTR_${transactionRef.slice(0, 60)}`;
  const proofHash = crypto.createHash("sha256").update(gatewayPaymentId.toUpperCase()).digest("hex");
  const verificationSignature = crypto.createHmac("sha256", HMAC_SECRET).update(`${claims.gatewayOrderId}|${gatewayPaymentId}|${proofHash}|${claims.uid}|${totalInr}`).digest("hex");
  const alreadySentOrderEmail = orderId ? sentPurchaseOrderIds.has(orderId) : false;
  if (orderId) addBoundedSetItem(sentPurchaseOrderIds, orderId, 5e3);
  const purchaseWaitEmail = buildCoursePurchaseWaitEmail({
    studentName,
    courseTitle,
    receiptNumber,
    totalInr,
    paymentRef: transactionRef,
    payerUpiId: payerUpiId || "UPI Transfer"
  });
  const emailRes = !alreadySentOrderEmail && studentEmail ? await sendAcademyEmail({
    to: studentEmail,
    subject: purchaseWaitEmail.subject,
    text: purchaseWaitEmail.text,
    html: purchaseWaitEmail.html,
    emailType: "purchase_wait"
  }) : { sent: alreadySentOrderEmail, reason: alreadySentOrderEmail ? null : "no_student_email" };
  const isSameAsAdminMailbox = studentEmail.toLowerCase() === ADMIN_PAYMENT_NOTIFY_EMAIL.toLowerCase();
  if (!alreadySentOrderEmail && !isSameAsAdminMailbox && (smtpState === "ready" || HAS_RESEND)) {
    const adminAlert = buildAdminPurchaseAlertEmail({
      studentName,
      studentEmail,
      courseTitle,
      receiptNumber,
      totalInr,
      paymentRef: transactionRef,
      payerUpiId: payerUpiId || "UPI Transfer"
    });
    await sendAcademyEmail({
      to: ADMIN_PAYMENT_NOTIFY_EMAIL,
      subject: adminAlert.subject,
      text: adminAlert.text,
      html: adminAlert.html,
      emailType: "admin_payment_alert"
    });
  }
  res.json({
    verified: true,
    orderStatus: "pending",
    emailSent: emailRes.sent,
    emailReason: emailRes.reason,
    emailMode: emailRes.sent ? "gmail_smtp" : "manual_gmail",
    payerUpiId,
    paymentGateway: "manual_upi",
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
    paymentMethod: claims.paymentMethod
  });
}));
app.post("/api/admin/notify-payment", wrapAsyncRoute(async (req, res) => {
  const authResult = await verifyBearerUser(req);
  if (!authResult) {
    res.status(401).json({ error: "Authentication required." });
    return;
  }
  const adminAllowed = await isAdminUser(authResult.decoded, authResult.token);
  if (!adminAllowed) {
    res.status(403).json({ error: "Administrator access required." });
    return;
  }
  if (!enforceRateLimit(adminApiLimiter, `admin:${authResult.decoded.uid}:${getClientIp(req)}`, res)) {
    return;
  }
  const toEmail = typeof req.body?.toEmail === "string" ? sanitizeHeaderValue(req.body.toEmail, 120) : "";
  const studentName = typeof req.body?.studentName === "string" ? sanitizeHeaderValue(req.body.studentName, 80) : "Student";
  const courseTitle = typeof req.body?.courseTitle === "string" ? sanitizeHeaderValue(req.body.courseTitle, 120) : "Course";
  const receiptNumber = typeof req.body?.receiptNumber === "string" ? sanitizeHeaderValue(req.body.receiptNumber, 40) : "";
  const totalInr = Number(req.body?.totalInr || 0);
  const statusType = req.body?.statusType;
  if (!STRICT_EMAIL_REGEX.test(toEmail)) {
    res.status(400).json({ error: "Valid student email is required." });
    return;
  }
  if (!["wait", "approved", "rejected"].includes(statusType)) {
    res.status(400).json({ error: "Invalid notification status type." });
    return;
  }
  const dedupeKey = `${toEmail.toLowerCase()}:${receiptNumber}:${statusType}`;
  const lastSentAt = recentDecisionEmailCooldown.get(dedupeKey) || 0;
  if (Date.now() - lastSentAt < 15e3) {
    res.json({
      sent: true,
      reason: "cooldown_recent",
      mode: "gmail_smtp"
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
    portalUrl: `${appOrigin}/?view=student`
  });
  const emailRes = await sendAcademyEmail({
    to: toEmail,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html,
    emailType: `admin_decision_${statusType}`
  });
  if (emailRes.sent) {
    setBoundedMapValue(recentDecisionEmailCooldown, dedupeKey, Date.now(), 2e3);
  }
  res.json({
    sent: emailRes.sent,
    reason: emailRes.reason,
    mode: emailRes.sent ? "gmail_smtp" : "manual_gmail"
  });
}));
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});
app.use(
  (err, req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const errObj = err;
    const status = typeof errObj?.status === "number" ? errObj.status : typeof errObj?.statusCode === "number" ? errObj.statusCode : 500;
    if (req.path.startsWith("/api")) {
      console.error("[API Error]", status, req.path, errObj?.message || err);
      const msg = errObj?.type === "entity.parse.failed" ? "Invalid JSON request body." : status >= 500 ? "Internal server error." : errObj?.message || "Request could not be processed.";
      res.status(status).json({ error: msg });
      return;
    }
    next(err);
  }
);
async function startServer() {
  const PORT = Number(process.env.PORT) || 3e3;
  await ensureSmtpVerifiedOnce();
  if (process.env.NODE_ENV !== "production") {
    const vitePkg = "vite";
    const { createServer: createViteServer } = await import(vitePkg);
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== "true",
        watch: process.env.DISABLE_HMR === "true" ? null : {}
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`alphorix server listening on http://0.0.0.0:${PORT}`);
  });
}
if (!IS_VERCEL) {
  void startServer();
}
var server_default = app;
export {
  server_default as default
};
