# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 11

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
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
| Payment Proof & Signature Verification | `server.ts` | Razorpay payments verify HMAC signatures via `crypto.timingSafeEqual`; manual UPI submissions enforce verified signed order tokens and anti-replay checks before activating enrollment. |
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
