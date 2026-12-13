export function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeEmailHeaderText(value: string, maxLen = 180): string {
  return value.replace(/[\r\n\0\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeEmailUrl(rawUrl: string): string {
  const cleaned = sanitizeEmailHeaderText(rawUrl, 500);
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return 'https://alphorix-trades.vercel.app/';
}

function formatRupees(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rs. ${safeAmount.toLocaleString('en-IN')}`;
}

function maskEmailForEmail(value: string): string {
  const clean = sanitizeEmailHeaderText(value, 120);
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0) return clean || 'Not provided';
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex + 1);
  if (!domain) return '***';
  return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}

function maskUpiHandle(value: string): string {
  const clean = sanitizeEmailHeaderText(value, 100);
  if (!clean) return 'Online Checkout';
  if (clean === 'Online Checkout' || clean === 'Online Checkout (Razorpay)' || clean === 'UPI Transfer') {
    return clean;
  }
  const atIndex = clean.indexOf('@');
  if (atIndex > 0) {
    const handle = clean.slice(0, atIndex);
    const provider = clean.slice(atIndex + 1);
    return `${handle.slice(0, Math.min(2, handle.length))}***@${provider}`;
  }
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 2)}***${clean.slice(-1)}`;
}

function maskPaymentRef(value: string): string {
  const clean = sanitizeEmailHeaderText(value, 80);
  if (!clean || clean === 'Under Review' || clean === 'Submitted') {
    return clean || 'Submitted';
  }
  const normalized = clean.startsWith('UTR_') ? clean.slice(4) : clean;
  if (normalized.length <= 4) return '****';
  return `****${normalized.slice(-4)}`;
}

export interface RenderedEmailContent {
  subject: string;
  text: string;
  html: string;
}

function wrapFormalPage(params: {
  documentLabel: string;
  bodyHtml: string;
  footerNote?: string;
}): string {
  const safeLabel = escapeEmailHtml(params.documentLabel);
  const footerLine = params.footerNote
    ? escapeEmailHtml(params.footerNote)
    : 'alphorix Trading Academy | Official Student Administration | alphorix.trades@gmail.com';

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

export function buildWelcomeEmail(params: {
  studentName: string;
  exploreCoursesUrl: string;
}): RenderedEmailContent {
  const rawName = sanitizeEmailHeaderText(params.studentName || 'Student', 80) || 'Student';
  const safeName = escapeEmailHtml(rawName);
  const safeUrlRaw = sanitizeEmailUrl(params.exploreCoursesUrl);
  const safeExploreUrl = escapeEmailHtml(safeUrlRaw);

  const subject = sanitizeEmailHeaderText(`Account Registration Confirmation - alphorix Trading Academy`);

  const text = [
    'ALPHORIX TRADING ACADEMY',
    'Student Registration Confirmation',
    '',
    `Dear ${rawName},`,
    '',
    `Thank you for registering your student account (${rawName}) with alphorix Trading Academy. Your profile is now active.`,
    '',
    'You may review our structured three-stage trading curriculum at any time using the link below:',
    safeUrlRaw,
    '',
    'Yours sincerely,',
    'Team alphorix',
    'alphorix Trading Academy',
    'alphorix.trades@gmail.com',
  ].join('\n');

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
    documentLabel: 'Student Registration Confirmation',
    bodyHtml,
  });

  return { subject, text, html };
}

export function buildCoursePurchaseWaitEmail(params: {
  studentName: string;
  courseTitle: string;
  receiptNumber: string;
  totalInr: number;
  paymentRef: string;
  payerUpiId?: string;
}): RenderedEmailContent {
  const rawName = sanitizeEmailHeaderText(params.studentName || 'Student', 80) || 'Student';
  const rawCourse = sanitizeEmailHeaderText(params.courseTitle || 'Course', 120) || 'Course';
  const rawReceipt = sanitizeEmailHeaderText(params.receiptNumber || 'Pending', 40) || 'Pending';
  const rawRef = maskPaymentRef(params.paymentRef || 'Submitted');
  const rawUpi = maskUpiHandle(params.payerUpiId || 'Online Checkout');
  const safeName = escapeEmailHtml(rawName);
  const safeCourse = escapeEmailHtml(rawCourse);
  const safeReceipt = escapeEmailHtml(rawReceipt);
  const safeAmount = escapeEmailHtml(formatRupees(params.totalInr));
  const safeRef = escapeEmailHtml(rawRef);
  const safeUpi = escapeEmailHtml(rawUpi);

  const subject = sanitizeEmailHeaderText(`Enrollment Receipt (${rawReceipt}) - alphorix Trading Academy`);

  const text = [
    'ALPHORIX TRADING ACADEMY',
    'Official Enrollment Receipt & Verification Notice',
    '',
    `Dear ${rawName},`,
    '',
    `We acknowledge receipt of your enrollment request for ${rawCourse}. Your payment submission is currently pending administrator verification.`,
    '',
    'Enrollment Summary:',
    `Student Name      : ${rawName}`,
    `Course Title      : ${rawCourse}`,
    `Amount Paid       : ${formatRupees(params.totalInr)}`,
    `Receipt Number    : ${rawReceipt}`,
    `Payment Reference : ${rawRef}`,
    `Payment Method    : ${rawUpi}`,
    'Current Status    : Waiting for Confirmation',
    '',
    'Upon confirmation by our administration team, course modules will be enabled automatically in your Student Portal under My Learning.',
    '',
    'Yours sincerely,',
    'Team alphorix',
    'alphorix Trading Academy',
    'alphorix.trades@gmail.com',
  ].join('\n');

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
    documentLabel: 'Official Enrollment Receipt',
    bodyHtml,
  });

  return { subject, text, html };
}

export function buildAdminDecisionEmail(params: {
  statusType: 'wait' | 'approved' | 'rejected';
  studentName: string;
  courseTitle: string;
  receiptNumber: string;
  totalInr: number;
  portalUrl: string;
}): RenderedEmailContent {
  const rawName = sanitizeEmailHeaderText(params.studentName || 'Student', 80) || 'Student';
  const rawCourse = sanitizeEmailHeaderText(params.courseTitle || 'Course', 120) || 'Course';
  const rawReceipt = sanitizeEmailHeaderText(params.receiptNumber || '', 40);
  const safePortalUrlRaw = sanitizeEmailUrl(params.portalUrl);
  const safeName = escapeEmailHtml(rawName);
  const safeCourse = escapeEmailHtml(rawCourse);
  const safeReceipt = escapeEmailHtml(rawReceipt);
  const safeAmount = escapeEmailHtml(formatRupees(params.totalInr));
  const safePortalUrl = escapeEmailHtml(safePortalUrlRaw);

  if (params.statusType === 'wait') {
    return buildCoursePurchaseWaitEmail({
      studentName: rawName,
      courseTitle: rawCourse,
      receiptNumber: rawReceipt,
      totalInr: params.totalInr,
      paymentRef: 'Under Review',
    });
  }

  if (params.statusType === 'approved') {
    const subject = sanitizeEmailHeaderText(`Course Access Activated (${rawReceipt}) - alphorix Trading Academy`);
    const text = [
      'ALPHORIX TRADING ACADEMY',
      'Official Enrollment Confirmation',
      '',
      `Dear ${rawName},`,
      '',
      `Your payment of ${formatRupees(params.totalInr)} for ${rawCourse} (Receipt ${rawReceipt}) has been verified and approved.`,
      '',
      'All course lessons are now active in your Student Portal:',
      safePortalUrlRaw,
      '',
      'Yours sincerely,',
      'Team alphorix',
      'alphorix Trading Academy',
      'alphorix.trades@gmail.com',
    ].join('\n');

    const bodyHtml = `
      <p style="margin:0 0 16px 0;">Dear ${safeName},</p>
      <p style="margin:0 0 18px 0;">This notice confirms that your payment of <strong>${safeAmount}</strong> (Receipt <strong>${safeReceipt}</strong>) has been verified. Full enrollment for <strong>${safeCourse}</strong> is now active in your Student Portal.</p>
      <p style="margin:0 0 24px 0;">
        <a href="${safePortalUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:11px 24px;background-color:#0F172A;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;border-radius:4px;">Open Student Portal</a>
      </p>
      <p style="margin:0;color:#334155;">Yours sincerely,<br /><strong>Team alphorix</strong><br />alphorix Trading Academy</p>
    `;

    const html = wrapFormalPage({
      documentLabel: 'Course Access Confirmation',
      bodyHtml,
    });

    return { subject, text, html };
  }

  const subject = sanitizeEmailHeaderText(`Payment Verification Required (${rawReceipt}) - alphorix Trading Academy`);
  const text = [
    'ALPHORIX TRADING ACADEMY',
    'Payment Verification Notice',
    '',
    `Dear ${rawName},`,
    '',
    `Our team was unable to match your payment transfer of ${formatRupees(params.totalInr)} for ${rawCourse} (Receipt ${rawReceipt}).`,
    '',
    'Please reply directly to this message or contact @alphorix.trades on Instagram with your payment screenshot and 12-digit UTR reference so we can complete verification.',
    '',
    'Yours sincerely,',
    'Team alphorix',
    'alphorix Trading Academy',
    'alphorix.trades@gmail.com',
  ].join('\n');

  const bodyHtml = `
      <p style="margin:0 0 16px 0;">Dear ${safeName},</p>
      <p style="margin:0 0 18px 0;">Our team could not match the transfer for <strong>${safeCourse}</strong> (${safeAmount}, Receipt <strong>${safeReceipt}</strong>).</p>
      <p style="margin:0 0 20px 0;">Please reply directly to this email or contact <strong>@alphorix.trades</strong> on Instagram with your payment screenshot and transaction reference number so our team can resolve verification promptly.</p>
      <p style="margin:0;color:#334155;">Yours sincerely,<br /><strong>Team alphorix</strong><br />alphorix Trading Academy</p>
  `;

  const html = wrapFormalPage({
    documentLabel: 'Payment Verification Notice',
    bodyHtml,
  });

  return { subject, text, html };
}

export function buildAdminPurchaseAlertEmail(params: {
  studentName: string;
  studentEmail: string;
  courseTitle: string;
  receiptNumber: string;
  totalInr: number;
  paymentRef: string;
  payerUpiId?: string;
}): RenderedEmailContent {
  const rawName = sanitizeEmailHeaderText(params.studentName || 'Student', 80) || 'Student';
  const rawEmail = maskEmailForEmail(params.studentEmail || 'Not provided');
  const rawCourse = sanitizeEmailHeaderText(params.courseTitle || 'Course', 120) || 'Course';
  const rawReceipt = sanitizeEmailHeaderText(params.receiptNumber || '', 40);
  const rawRef = maskPaymentRef(params.paymentRef || '');
  const rawUpi = maskUpiHandle(params.payerUpiId || 'Online Checkout');

  const safeStudent = escapeEmailHtml(rawName);
  const safeEmail = escapeEmailHtml(rawEmail);
  const safeCourse = escapeEmailHtml(rawCourse);
  const safeReceipt = escapeEmailHtml(rawReceipt);
  const safeAmount = escapeEmailHtml(formatRupees(params.totalInr));
  const safeRef = escapeEmailHtml(rawRef);
  const safeUpi = escapeEmailHtml(rawUpi);

  const subject = sanitizeEmailHeaderText(`New Course Purchase (${rawReceipt}) - ${rawName}`);

  const text = [
    'ALPHORIX TRADING ACADEMY',
    'Administrator Course Purchase Notification',
    '',
    'A student has submitted a course purchase and is awaiting confirmation:',
    '',
    `Student Name      : ${rawName}`,
    `Student Email     : ${rawEmail}`,
    `Course Purchased  : ${rawCourse}`,
    `Amount Paid       : ${formatRupees(params.totalInr)}`,
    `Receipt Number    : ${rawReceipt}`,
    `UPI / Mode        : ${rawUpi}`,
    `UTR / Payment Ref : ${rawRef}`,
    '',
    'Please open the alphorix Admin Console -> Payments & Settings and click "Approve & Give Video Access" once verified.',
    '',
    'alphorix Trading Academy',
  ].join('\n');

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
    documentLabel: 'New Course Purchase Notification',
    bodyHtml,
  });

  return { subject, text, html };
}

