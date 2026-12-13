# Security Summary

**Reviewed Files**: 26
**Issues Resolved**: 15

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unauthenticated Bank & Invite Link Access | `firestore.rules`, `src/services/academyService.ts`, `src/App.tsx`, `src/components/CheckoutModal.tsx` | 585 | `/settings/payment` (bank account number, IFSC, UPI ID, QR URL) and `/settings/mentorship` (`whatsappGroupLink`) allowed unauthenticated public reads. | High | Fixed | Restricted `/settings/payment` `get` to `isVerifiedUser()` (`CheckoutModal` fetches only when signed in) and moved WhatsApp invite links into `/settings/mentorshipPrivate` readable only by `isAdmin() || isEnrolled('mentorship')`. |
| Duplicate UTR Replay & Weak Proof Format | `firestore.rules`, `server.ts`, `src/services/academyService.ts`, `firebase-blueprint.json` | 496 | Orders accepted short 4-character refs and had no database uniqueness index preventing two users or accounts from submitting the same UTR/payment ID. | High | Fixed | Enforced strict 6–60 char UTR & UPI VPA validation in `/api/payments/verify`, generated SHA-256 `proofHash` bound into HMAC signature, and created immutable `/paymentProofClaims/{proofHash}` claims atomically inside `orders` creation. |
| Verified Token Email Binding | `firestore.rules` | 476 | Client writes to `users`, `orders`, `enrollments`, and `supportMessages` did not verify that the stored email matched the caller's verified Auth token email. | Medium | Fixed | Enforced `incoming().email.lower() == request.auth.token.email.lower()` (or `userEmail`) on `users`, `orders`, `enrollments`, and `supportMessages` creation rules. |
| PII, UTR & Bank Detail Exposure in Emails, UI & Exports | `emailTemplates.ts`, `server.ts`, `src/utils/formatters.ts`, `src/components/CheckoutModal.tsx`, `src/components/StudentDashboard.tsx`, `src/components/AdminDashboard.tsx` | 32 | Student emails, phones, addresses, UPI IDs, UTR references, and admin bank account numbers were rendered in cleartext across screens, emails, downloadable receipts/SVG bills, and SMTP warning logs. | Medium | Fixed | Added masking helpers (`maskEmail`, `maskPhone`, `maskAddress`, `maskUpiId`, `maskUtr`, `maskAccountNumber`, `maskIfsc`), masked emails/UTRs/UPIs in transactional emails and downloadable receipts/bills, masked Gmail username in SMTP warnings, masked bank fields by default, and added a Privacy Shield + per-row Show/Hide toggles across Admin views. |
| Host Header Handling | `server.ts` | 384 | `resolveAppOrigin()` trusted raw `X-Forwarded-Host` and `Host` headers when generating links in transactional emails. | Medium | Fixed | Added `isAllowedHostHeader()` allowlisting the production domain, preview subdomains, and local development hosts with canonical fallback. |
| Cross-Origin API Protection | `server.ts` | 1025 | `/api/*` allowed cross-origin browser `Origin` headers without validating trusted origins on requests. | Medium | Fixed | Added `isAllowedOriginHeader()` middleware rejecting untrusted cross-origin `Origin` headers with HTTP `403`, and set `no-store` caching on all `/api/*` responses. |
| API Abuse & Email Rate Limits | `server.ts` | 1002 | Coupon checks, order initialization, welcome emails, and admin endpoints lacked per-user/IP rate limits and cooldown caps. | Medium | Fixed | Added bounded sliding-window rate limiters (`apiGlobalLimiter`, `couponLimiter`, `orderCreateLimiter`, `orderVerifyLimiter`, `welcomeEmailLimiter`, `adminApiLimiter`) plus a 60s cooldown and 2-email cap per user on welcome emails. |
| Email Header & URL Safety | `server.ts`, `emailTemplates.ts` | 499 | Email header fields (`To`, `Subject`, names) and template links accepted raw input strings without stripping control characters or checking protocols. | Medium | Fixed | Added `sanitizeHeaderValue()` / `sanitizeEmailHeaderText()` to strip CR/LF/control characters, strict email format checks (`STRICT_EMAIL_REGEX`), and `sanitizeEmailUrl()` restricting email CTAs to HTTP/HTTPS links. |
| Binary Upload Signature Checks | `server.ts` | 926 | QR image and lesson video uploads checked only `Content-Type` and filename extensions without inspecting file signatures. | Medium | Fixed | Added `hasValidImageMagicBytes()` (PNG/JPG/WebP) and `hasValidVideoMagicBytes()` (MP4/MOV/WebM), stream abort cleanup, and `Content-Security-Policy: default-src 'none'; sandbox` on static media routes. |
| Sensitive Metadata Minimization | `server.ts` | 1451 | Public `/api/payments/config` and verification JSON returned admin email addresses and raw upstream error strings. | Low | Fixed | Removed admin email fields from public config/verify JSON responses, disabled `X-Powered-By`, and returned sanitized error messages on upstream failures. |
| Security Response Headers | `server.ts`, `vercel.json` | 1040 | Global responses did not explicitly include `nosniff`, `Referrer-Policy`, `Permissions-Policy`, or `Strict-Transport-Security`. | Low | Fixed | Added `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security` (HTTPS), and `no-store` `/api/*` headers in both Express and Vercel routing config. |
| Firestore Order & Slot Integrity | `firestore.rules` | 184 | Order rules validated field bounds individually without verifying `totalInr == subtotalInr - discountInr + gstInr`, and mentorship slot updates did not block repeat increments by already-enrolled users. | High | Fixed | Enforced exact arithmetic checks on order totals (`discountInr <= subtotalInr`), restricted mentorship slot increments to accounts without an active/pending/completed enrollment, and restricted QR/WhatsApp URL prefixes. |
| Client URL & Link Safety | `src/utils/mediaSource.ts`, `src/components/StudentDashboard.tsx`, `src/components/CheckoutModal.tsx`, `src/components/AdminDashboard.tsx`, `src/components/HomeSections.tsx`, `src/components/ExplorePages.tsx`, `src/components/Footer.tsx` | 11 | Non-local external video/WhatsApp links allowed plain `http://` URLs, QR images lacked URL validation before rendering, and external links used `rel="noreferrer"` without `noopener`. | Medium | Fixed | Added `getSafeImageUrl()` and `getSafeHttpsUrl()`, restricted external media/WhatsApp links to `https://` (local dev exempt for localhost), and added `rel="noopener noreferrer"` on external links. |
| SVG Receipt XML Escaping | `src/components/StudentDashboard.tsx` | 264 | Downloaded SVG mentorship bills escaped only partial fields and omitted apostrophes and `billId` / `receiptNumber`. | Low | Fixed | Applied full 5-character XML entity escaping (`escapeXml`) across all interpolated SVG text fields. |
| Unused Server Package Cleanup | `package.json` | 26 | Unused `firebase-admin` dependency pulled in an outdated gRPC package flagged by dependency audits. | Low | Fixed | Removed `firebase-admin` from `package.json` since server token verification uses native Node `crypto` RS256 verification. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Credential & Secret Isolation | `.env.example`, `server.ts`, `src/firebase.ts` | Email passwords, Razorpay secret keys, and optional `PAYMENT_HMAC_SECRET` live only in server `process.env`; browser code uses only public Firebase web keys and server-verified JWTs. |
| Authentication & Admin Access | `server.ts`, `firestore.rules` | Protected `/api/*` endpoints verify Firebase ID tokens cryptographically (`verifyBearerUser` RS256 with issuer/audience/expiry checks) and enforce server-verified `email_verified` + canonical admin email checks. |
| Server-Side Price Integrity | `server.ts` | Course prices and coupon discounts are recalculated on the server from Firestore/baseline pricing and cryptographically signed into tamper-proof order tokens (`HMAC-SHA256`) before payment confirmation. |
| Payment Proof & Anti-Replay Verification | `server.ts`, `firestore.rules` | Razorpay payments verify HMAC signatures via `crypto.timingSafeEqual`; manual UPI submissions enforce 6–60 char UTR + VPA syntax checks, signed order tokens, and unique SHA-256 `paymentProofClaims` entries preventing UTR reuse. |
| Student PII, Bank & Private Link Access | `firestore.rules`, `src/services/academyService.ts`, `src/components/AdminDashboard.tsx`, `src/components/CheckoutModal.tsx`, `src/components/StudentDashboard.tsx`, `emailTemplates.ts` | Student documents and orders are strictly owner/admin-scoped with email-claim matching; receiving bank settings require verified sign-in; mentorship WhatsApp group links live in `mentorshipPrivate` for enrolled mentorship students only; UI/email/receipt surfaces mask PII, UTRs, UPI IDs, and bank account/IFSC details by default. |
| Database Access Control | `firestore.rules` | Default deny-all rule (`allow read, write: if false`), strict schema validation, owner/admin-scoped PII access, and server-timestamp enforcement across all collections. |

---

## PoC Verification

### 1. Untrusted Host Header in Email Link Generation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Host Header Manipulation |
| Impact | Medium |
| Affected File | `server.ts:384` |
| Test Scenario | `GET /api/payments/create-order` or `/api/email/welcome` sent with `X-Forwarded-Host: attacker.example` |

#### How It Was Fixed
`resolveAppOrigin(req)` now validates incoming `X-Forwarded-Host` and `Host` values against `isAllowedHostHeader()`, rejecting unrecognized domains and falling back to the canonical `https://alphorix-trades.vercel.app` origin.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request with `X-Forwarded-Host: attacker.example` enters `resolveAppOrigin(req)` | Header extracted at `server.ts:413` |
| 2 | Reaches `isAllowedHostHeader('attacker.example')` at `server.ts:384` | Not in canonical, localhost, `*.vercel.app` preview, or `*.run.app` allowlist (`false`) |
| 3 | Falls back to canonical configured origin | **Handled Safely (`https://alphorix-trades.vercel.app`)** |

#### Conclusion
**Fix Verified** - Spoofed host headers can no longer alter action links inside transactional academy emails.

---

### 2. Cross-Origin Browser Request Rejection
#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted Cross-Origin API Request |
| Impact | Medium |
| Affected File | `server.ts:1025` |
| Test Scenario | `POST /api/payments/validate-coupon` with header `Origin: https://evil.example` |

#### How It Was Fixed
API middleware inspects every `Origin` header via `isAllowedOriginHeader()` and immediately rejects unrecognized cross-origin requests with HTTP `403`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `POST /api/payments/validate-coupon` with `Origin: https://evil.example` reaches `/api` middleware | Enters check at `server.ts:1055` |
| 2 | `isAllowedOriginHeader('https://evil.example')` checks parsed host via `isAllowedHostHeader()` | Returns `false` |
| 3 | Middleware stops execution | **Handled Safely (`403 Cross-origin request rejected.`)** |

#### Conclusion
**Fix Verified** - Unrecognized external origins cannot call authenticated or state-changing API endpoints.

---

### 3. Forged / Tampered Bearer Token on Payment & Admin APIs
#### Summary
| Field | Value |
|---|---|
| Issue Type | Authentication Bypass Attempt |
| Impact | High |
| Affected File | `server.ts:862` |
| Test Scenario | `POST /api/payments/create-order` with forged RS256/invalid JWT `Authorization: Bearer eyJhbGciOiJSUzI1NiIsImtpZCI6ImZha2UifQ.e30.ZmFrZQ` |

#### How It Was Fixed
`verifyBearerUser()` verifies the JWT header algorithm (`RS256`), key ID (`kid`) against Google's official JWKS keys (`node:crypto`), expiration (`exp`), issued-at (`iat`), issuer (`iss`), and audience (`aud`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Forged Bearer token arrives at `POST /api/payments/create-order` | Enters `verifyBearerUser(req)` at `server.ts:1656` |
| 2 | `verifyFirebaseJwt()` validates `kid`, signature, and claims against Google JWKS | Verification fails (`null`) |
| 3 | Route aborts before reading Firestore or issuing order tokens | **Handled Safely (`401 Authentication required`)** |

#### Conclusion
**Fix Verified** - Unsigned or forged bearer tokens are rejected before accessing payment or admin handlers.

---

### 4. Coupon Validation & Email Rate Limiting
#### Summary
| Field | Value |
|---|---|
| Issue Type | Automated Brute-Force / Email Flooding |
| Impact | Medium |
| Affected File | `server.ts:1002` |
| Test Scenario | Rapid burst of `16+` requests within 60s to `/api/payments/validate-coupon` or `4+` requests to `/api/email/welcome` |

#### How It Was Fixed
Sliding-window rate limiters cap requests per user/IP (`couponLimiter`: 15/min, `welcomeEmailLimiter`: 3/10min + 60s cooldown + max 2 sends per UID) and return HTTP `429` with `Retry-After`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Requests 1–15 arrive within 60s for the same user/IP | Allowed and recorded in bounded window map |
| 2 | Request 16 calls `enforceRateLimit(couponLimiter, ...)` at `server.ts:1631` | `recent.length >= maxHits` (`15`) |
| 3 | `Retry-After` header set and request rejected | **Handled Safely (`429 Too many requests`)** |

#### Conclusion
**Fix Verified** - Automated coupon guessing and email trigger abuse are throttled cleanly.

---

### 5. Malicious File Upload Disguised with Valid Extension
#### Summary
| Field | Value |
|---|---|
| Issue Type | Arbitrary File Content Upload |
| Impact | Medium |
| Affected File | `server.ts:926`, `server.ts:1214` |
| Test Scenario | Admin upload to `/api/admin/upload-image` with `X-Filename: qr.png` and HTML/script payload `<html>...` |

#### How It Was Fixed
`hasValidImageMagicBytes()` and `hasValidVideoMagicBytes()` inspect leading bytes before writing completes, unlink any partial temp file on mismatch or connection abort, and serve stored files under a sandboxed `Content-Security-Policy: default-src 'none'; sandbox` header.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Upload stream begins with `<html>` bytes and `Content-Type: image/png` | Enters `req.on('data')` check at `server.ts:1210` |
| 2 | `hasValidImageMagicBytes(headBuffer, '.png')` checks PNG magic header (`89 50 4E 47 0D 0A 1A 0A`) | Returns `false` |
| 3 | Stream paused, destroyed, temp file unlinked | **Handled Safely (`400 Invalid image file signature`)** |

#### Conclusion
**Fix Verified** - Disguised HTML or script payloads are rejected and purged before disk persistence.

---

### 6. Order Total Tampering & Repeated Mentorship Slot Exhaustion in Firestore
#### Summary
| Field | Value |
|---|---|
| Issue Type | Client-Submitted Price / Capacity Manipulation |
| Impact | High |
| Affected File | `firestore.rules:184`, `firestore.rules:578` |
| Test Scenario | Authenticated write creating `/orders/{id}` with `subtotalInr: 9999, discountInr: 0, gstInr: 0, totalInr: 1`, or updating `/settings/mentorship` `filledSlots` when the user already holds a mentorship enrollment |

#### How It Was Fixed
`isValidOrder` enforces `discountInr <= subtotalInr` and exact integer arithmetic `totalInr == subtotalInr - discountInr + gstInr`. Mentorship slot increments on `/settings/mentorship` now require that the user does not already hold an active, pending, or completed mentorship enrollment and that the batched enrollment status starts as `'pending'`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Tampered `/orders/{id}` write enters `allow create` at `firestore.rules:451` | `isValidOrder(incoming())` runs |
| 2 | `data.totalInr == data.subtotalInr - data.discountInr + data.gstInr` evaluates `1 == 9999` | Evaluates `false` |
| 3 | Firestore rejects transaction atomically | **Handled Safely (`PERMISSION_DENIED`)** |

#### Conclusion
**Fix Verified** - Direct client Firestore writes cannot falsify order totals or repeatedly consume mentorship capacity.

---

### 7. Unauthenticated Access to Bank Details & Private Mentorship Invite Link
#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Configuration Exposure |
| Impact | High |
| Affected File | `firestore.rules:585`, `src/services/academyService.ts:357` |
| Test Scenario | Unauthenticated read of `/settings/payment` (`bankName`, `accountNumber`, `ifscCode`, `upiId`) or `/settings/mentorship` (`whatsappGroupLink`) |

#### How It Was Fixed
`/settings/payment` `get` now requires `isVerifiedUser()`, and `CheckoutModal` only fetches payment settings after Firebase sign-in. The mentorship WhatsApp invite link was separated into `/settings/mentorshipPrivate`, readable only by `isAdmin()` or students with an active/completed mentorship enrollment (`isEnrolled('mentorship')`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated visitor opens site or queries `/settings/payment` / `/settings/mentorshipPrivate` | Enters `match /settings/{settingId}` at `firestore.rules:585` |
| 2 | Evaluates `settingId == 'payment' && isVerifiedUser()` and `settingId == 'mentorshipPrivate' && (isAdmin() \|\| isEnrolled('mentorship'))` | Both evaluate `false` (`request.auth == null`) |
| 3 | Firestore blocks read and client omits private invite URL | **Handled Safely (`PERMISSION_DENIED`)** |

#### Conclusion
**Fix Verified** - Unauthenticated visitors can no longer read receiving bank account details or private mentorship invite links.

---

### 8. Duplicate UTR / Payment Reference Replay Prevention
#### Summary
| Field | Value |
|---|---|
| Issue Type | Payment Proof Replay |
| Impact | High |
| Affected File | `server.ts:1969`, `firestore.rules:496`, `src/services/academyService.ts:520` |
| Test Scenario | Submitting an already-claimed UTR reference ID (or malformed 3-character string) across accounts or multiple courses |

#### How It Was Fixed
`/api/payments/verify` enforces strict 6–60 character UTR format and UPI handle checks, computes a SHA-256 `proofHash`, binds it into the HMAC signature, and `commitVerifiedOrderAndEnrollment()` atomically writes `/paymentProofClaims/{proofHash}` (`allow update: if false;`) alongside the `/orders/{orderId}` write.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Second order submits the same UTR reference to `/api/payments/verify` | Produces identical SHA-256 `proofHash` at `server.ts:1970` |
| 2 | `commitVerifiedOrderAndEnrollment()` commits `batch.set(doc(db, 'paymentProofClaims', cleanProofHash), ...)` | Enters `match /paymentProofClaims/{claimId}` at `firestore.rules:496` |
| 3 | Document already exists (`allow update: if false;` prevents overwrite) | **Handled Safely (`PERMISSION_DENIED` — batch rolled back)** |

#### Conclusion
**Fix Verified** - Previously used UTR or gateway payment IDs cannot be replayed across multiple orders until an admin permanently deletes a rejected order.

---

### 9. Student PII, UTR & Bank Account Masking Across Emails, Exports & Admin Console
#### Summary
| Field | Value |
|---|---|
| Issue Type | On-Screen & Outbound Sensitive Data Minimization |
| Impact | Medium |
| Affected File | `emailTemplates.ts:32`, `src/utils/formatters.ts:59`, `src/components/AdminDashboard.tsx:191`, `src/components/CheckoutModal.tsx:530`, `src/components/StudentDashboard.tsx:271` |
| Test Scenario | Triggering confirmation/admin alert emails, exporting text receipts or SVG mentorship bills, or opening Admin Students / Payments / Leads screens |

#### How It Was Fixed
Added centralized masking utilities (`maskEmail`, `maskPhone`, `maskAddress`, `maskUpiId`, `maskUtr`, `maskAccountNumber`, `maskIfsc`). Emails, UPI handles, and UTR references are masked inside confirmation/admin emails and downloaded receipts/SVG bills; receiving bank account/IFSC fields stay masked unless unlocked; and Admin Console enables Privacy Shield masking by default with per-row verification toggles.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Admin opens Students, Payments, or Leads tab, or system sends `buildCoursePurchaseWaitEmail()` | Default `privacyMasked = true` in `AdminDashboard` / `maskPaymentRef()` in `emailTemplates.ts` |
| 2 | Renders `maskEmail()`, `maskPhone()`, `maskAddress()`, `maskUpiId()`, `maskUtr()`, `maskAccountNumber()` | Full raw UTR/UPI/account numbers stay hidden (`****1234`, `ab***@gmail.com`) |
| 3 | Admin clicks `Verify Proof` or `Show` only for the specific row under review | **Handled Safely (Minimized exposure by default)** |

#### Conclusion
**Fix Verified** - Student contact details, UPI handles, UTRs, and receiving bank credentials are protected against shoulder-surfing and plaintext inbox/file leaks.

