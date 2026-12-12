# Security Specification: Crestline Trading Academy

## 1. Data Invariants
1. A student cannot read protected lessons (`/courses/{courseId}/lessons/{lessonId}`) unless they hold a verified enrollment document at `/enrollments/{uid}_{courseId}` or are an administrator.
2. An enrollment cannot be created by a student without an atomic verified order document (`/orders/{orderId}`) in the same batch whose `userId` and `courseId` match.
3. Users cannot self-assign `role: "admin"` on user profile creation or update; admin privileges are gated strictly by verified email (`alphorix.trade@gmail.com` with `email_verified == true`), supporting up to 6 authorized admin devices via `/adminDevices/{deviceId}`.
4. Orders are append-only by students with `status: "paid"`; students cannot update or delete orders after creation.
5. Certificates can only be minted when the student's enrollment document exists and has `progressPercent == 100`.
6. Leads contain visitor PII and are write-only for visitors, readable/manageable only by admins.
7. Coupons cannot be listed by non-admins to prevent scraping.
8. Student support messages (`/supportMessages/{messageId}`) are readable only by their owning student (`userId == request.auth.uid`) or verified admin; students cannot spoof `adminReply`, fake another user's `userId`, or impersonate admin updates.
9. Student trading journal entries (`/tradingJournal/{entryId}`) are private personal records readable, writable, and deletable strictly by the owning student (`userId == request.auth.uid`) or verified admin; cross-student reads/writes or immutable `userId`/`createdAt` tampering are rejected.

## 2. The "Dirty Dozen" Payloads
1. **Self-Role Escalation**: Student creates `/users/u1` with `role: "admin"` -> `PERMISSION_DENIED`.
2. **Profile Role Tampering**: Student updates `/users/u1` adding `role: "admin"` -> `PERMISSION_DENIED`.
3. **Ghost Field Shadow Write**: Student creates `/users/u1` with extra `isVerifiedPro: true` -> `PERMISSION_DENIED`.
4. **Unenrolled Lesson Scraping**: Unenrolled student queries `/courses/options-trading/lessons` -> `PERMISSION_DENIED`.
5. **Unauthenticated Course Creation**: Non-admin creates `/courses/fake-course` -> `PERMISSION_DENIED`.
6. **Spoofed Enrollment Without Order**: Student creates `/enrollments/u1_options-trading` without atomic order write -> `PERMISSION_DENIED`.
7. **Cross-User Order Forgery**: Student `u1` creates `/orders/ord1` with `userId: "u2"` -> `PERMISSION_DENIED`.
8. **Order Tampering / Free Refund**: Student updates `/orders/ord1` changing `totalInr` or `status` -> `PERMISSION_DENIED`.
9. **Premature Certificate Minting**: Student with `progressPercent: 40` creates `/certificates/cert1` -> `PERMISSION_DENIED`.
10. **Lead PII Scraping**: Non-admin lists `/leads` -> `PERMISSION_DENIED`.
11. **Coupon Scraping**: Non-admin lists `/coupons` -> `PERMISSION_DENIED`.
12. **ID Poisoning / Timestamp Spoofing**: Student submits 500-char document ID or backdated `createdAt` -> `PERMISSION_DENIED`.
13. **Cross-Student Message Read / Reply Forgery**: Student `u1` creates `/supportMessages/m1` with `adminReply: "Approved"` or updates another student's message -> `PERMISSION_DENIED`.
14. **Cross-Student Trading Journal Tampering**: Student `u1` reads, creates with `userId: "u2"`, or modifies `/tradingJournal/j_u2` belonging to student `u2` -> `PERMISSION_DENIED`.
