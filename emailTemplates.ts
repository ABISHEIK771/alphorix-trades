export function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRupees(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `Rs. ${safeAmount.toLocaleString('en-IN')}`;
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
  const rawName = (params.studentName || 'Student').trim() || 'Student';
  const safeName = escapeEmailHtml(rawName);
  const safeExploreUrl = escapeEmailHtml(params.exploreCoursesUrl);

  const subject = `Account Registration Confirmation - alphorix Trading Academy`;

  const text = [
    'ALPHORIX TRADING ACADEMY',
    'Student Registration Confirmation',
    '',
    `Dear ${rawName},`,
    '',
    `Thank you for registering your student account (${rawName}) with alphorix Trading Academy. Your profile is now active.`,
    '',
    'You may review our structured three-stage trading curriculum at any time using the link below:',
    params.exploreCoursesUrl,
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
  const rawName = (params.studentName || 'Student').trim() || 'Student';
  const safeName = escapeEmailHtml(rawName);
  const safeCourse = escapeEmailHtml(params.courseTitle || 'Course');
  const safeReceipt = escapeEmailHtml(params.receiptNumber || 'Pending');
  const safeAmount = escapeEmailHtml(formatRupees(params.totalInr));
  const safeRef = escapeEmailHtml(params.paymentRef || 'Submitted');
  const safeUpi = escapeEmailHtml(params.payerUpiId || 'Online Checkout');

  const subject = `Enrollment Receipt (${params.receiptNumber}) - alphorix Trading Academy`;

  const text = [
    'ALPHORIX TRADING ACADEMY',
    'Official Enrollment Receipt & Verification Notice',
    '',
    `Dear ${rawName},`,
    '',
    `We acknowledge receipt of your enrollment request for ${params.courseTitle}. Your payment submission is currently pending administrator verification.`,
    '',
    'Enrollment Summary:',
    `Student Name      : ${rawName}`,
    `Course Title      : ${params.courseTitle}`,
    `Amount Paid       : ${formatRupees(params.totalInr)}`,
    `Receipt Number    : ${params.receiptNumber}`,
    `Payment Reference : ${params.paymentRef}`,
    `Payment Method    : ${params.payerUpiId || 'Online Checkout'}`,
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
  const rawName = (params.studentName || 'Student').trim() || 'Student';
  const safeName = escapeEmailHtml(rawName);
  const safeCourse = escapeEmailHtml(params.courseTitle || 'Course');
  const safeReceipt = escapeEmailHtml(params.receiptNumber || '');
  const safeAmount = escapeEmailHtml(formatRupees(params.totalInr));
  const safePortalUrl = escapeEmailHtml(params.portalUrl);

  if (params.statusType === 'wait') {
    return buildCoursePurchaseWaitEmail({
      studentName: rawName,
      courseTitle: params.courseTitle,
      receiptNumber: params.receiptNumber,
      totalInr: params.totalInr,
      paymentRef: 'Under Review',
    });
  }

  if (params.statusType === 'approved') {
    const subject = `Course Access Activated (${params.receiptNumber}) - alphorix Trading Academy`;
    const text = [
      'ALPHORIX TRADING ACADEMY',
      'Official Enrollment Confirmation',
      '',
      `Dear ${rawName},`,
      '',
      `Your payment of ${formatRupees(params.totalInr)} for ${params.courseTitle} (Receipt ${params.receiptNumber}) has been verified and approved.`,
      '',
      'All course lessons are now active in your Student Portal:',
      params.portalUrl,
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

  const subject = `Payment Verification Required (${params.receiptNumber}) - alphorix Trading Academy`;
  const text = [
    'ALPHORIX TRADING ACADEMY',
    'Payment Verification Notice',
    '',
    `Dear ${rawName},`,
    '',
    `Our team was unable to match your payment transfer of ${formatRupees(params.totalInr)} for ${params.courseTitle} (Receipt ${params.receiptNumber}).`,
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
  const safeStudent = escapeEmailHtml(params.studentName || 'Student');
  const safeEmail = escapeEmailHtml(params.studentEmail || 'Not provided');
  const safeCourse = escapeEmailHtml(params.courseTitle || 'Course');
  const safeReceipt = escapeEmailHtml(params.receiptNumber || '');
  const safeAmount = escapeEmailHtml(formatRupees(params.totalInr));
  const safeRef = escapeEmailHtml(params.paymentRef || '');
  const safeUpi = escapeEmailHtml(params.payerUpiId || 'Online Checkout');

  const subject = `New Course Purchase (${params.receiptNumber}) - ${params.studentName}`;

  const text = [
    'ALPHORIX TRADING ACADEMY',
    'Administrator Course Purchase Notification',
    '',
    'A student has submitted a course purchase and is awaiting confirmation:',
    '',
    `Student Name      : ${params.studentName}`,
    `Student Email     : ${params.studentEmail || 'Not provided'}`,
    `Course Purchased  : ${params.courseTitle}`,
    `Amount Paid       : ${formatRupees(params.totalInr)}`,
    `Receipt Number    : ${params.receiptNumber}`,
    `UPI / Mode        : ${params.payerUpiId || 'Online Checkout'}`,
    `UTR / Payment Ref : ${params.paymentRef}`,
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

