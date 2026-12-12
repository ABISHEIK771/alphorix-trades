/**
 * Adversarial Security Rules Verification Matrix ("Dirty Dozen")
 * Reference test suite documenting expected PERMISSION_DENIED outcomes
 * for Crestline Trading Academy Firestore security rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'anonymous' | 'student_u1' | 'student_u2';
  payload?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const dirtyDozenTests: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Self-role escalation on user creation',
    collectionPath: 'users/u1',
    operation: 'create',
    actor: 'student_u1',
    payload: { uid: 'u1', role: 'admin', displayName: 'Attacker', email: 'u1@example.com' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Role tampering on user update',
    collectionPath: 'users/u1',
    operation: 'update',
    actor: 'student_u1',
    payload: { role: 'admin' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow ghost field on user profile',
    collectionPath: 'users/u1',
    operation: 'create',
    actor: 'student_u1',
    payload: { uid: 'u1', role: 'student', ghostFlag: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unenrolled student reading protected lessons',
    collectionPath: 'courses/options-trading/lessons',
    operation: 'list',
    actor: 'student_u1',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Student creating a course',
    collectionPath: 'courses/rogue-course',
    operation: 'create',
    actor: 'student_u1',
    payload: { id: 'rogue-course', title: 'Free Course', priceInr: 0 },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Spoofed enrollment without atomic paid order',
    collectionPath: 'enrollments/u1_options-trading',
    operation: 'create',
    actor: 'student_u1',
    payload: { enrollmentId: 'u1_options-trading', userId: 'u1', courseId: 'options-trading', orderId: 'nonexistent' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Cross-user order forgery',
    collectionPath: 'orders/ord_forged',
    operation: 'create',
    actor: 'student_u1',
    payload: { orderId: 'ord_forged', userId: 'u2', courseId: 'options-trading' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Student mutating paid order total',
    collectionPath: 'orders/ord_real',
    operation: 'update',
    actor: 'student_u1',
    payload: { totalInr: 0, status: 'refunded' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Minting certificate before 100% progress',
    collectionPath: 'certificates/cert_early',
    operation: 'create',
    actor: 'student_u1',
    payload: { certificateId: 'cert_early', userId: 'u1', courseId: 'options-trading' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Non-admin listing lead inquiries (PII leak)',
    collectionPath: 'leads',
    operation: 'list',
    actor: 'student_u1',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Non-admin scraping active coupons',
    collectionPath: 'coupons',
    operation: 'list',
    actor: 'student_u1',
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Spoofed createdAt timestamp on order',
    collectionPath: 'orders/ord_backdated',
    operation: 'create',
    actor: 'student_u1',
    payload: { orderId: 'ord_backdated', userId: 'u1', createdAt: '2020-01-01T00:00:00Z' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Student forging adminReply on support message creation',
    collectionPath: 'supportMessages/msg_forged',
    operation: 'create',
    actor: 'student_u1',
    payload: { id: 'msg_forged', userId: 'u1', status: 'replied', adminReply: 'Fake approval' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Cross-student trading journal forgery',
    collectionPath: 'tradingJournal/tj_forged',
    operation: 'create',
    actor: 'student_u1',
    payload: { id: 'tj_forged', userId: 'u2', tradeDate: '2026-12-11', symbol: 'XAUUSD' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
