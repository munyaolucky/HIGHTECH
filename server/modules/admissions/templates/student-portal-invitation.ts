export interface StudentPortalInvitationEmailInput {
  studentName: string;
  registrationNumber: string;
  programmeName: string;
  activationUrl: string;
  expiresAtIso: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatNairobiExpiry(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return `${date.toLocaleString('en-KE', {
      timeZone: 'Africa/Nairobi',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })} (EAT)`;
  } catch {
    return iso;
  }
}

export function renderStudentPortalInvitationEmail(
  input: StudentPortalInvitationEmailInput
): { subject: string; text: string; html: string } {
  const expiryLabel = formatNairobiExpiry(input.expiresAtIso);
  const subject = 'Activate Your HIGHTECH INTERNATIONAL COLLEGE Student Portal Account';

  const text = [
    `Dear ${input.studentName},`,
    '',
    'Congratulations on your admission to HIGHTECH INTERNATIONAL COLLEGE.',
    `Your registration number is: ${input.registrationNumber}`,
    `Programme: ${input.programmeName}`,
    '',
    'To activate your student portal account and create your password, open the secure link below:',
    input.activationUrl,
    '',
    `This single-use link expires on ${expiryLabel}.`,
    'For your security, no password is ever sent by email.',
    '',
    'After activating your account, please sign in to complete your personal profile and upload any remaining required documents for final enrolment.',
    '',
    'If you did not apply to HIGHTECH INTERNATIONAL COLLEGE, please ignore this email or contact the Admissions Office.',
    '',
    'Admissions Office',
    'HIGHTECH INTERNATIONAL COLLEGE',
  ].join('\n');

  const html = `<!doctype html>
<html lang="en">
<body style="font-family:Segoe UI,Arial,sans-serif;background:#f4f7fb;color:#102d50;margin:0;padding:24px;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #d9e2ec;border-radius:12px;overflow:hidden;">
    <div style="background:#102d50;color:#ffffff;padding:20px 24px;">
      <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#ffc400;font-weight:700;">
        HIGHTECH INTERNATIONAL COLLEGE
      </div>
      <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;">Activate Your Student Portal Account</h1>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.6;color:#243b53;">
      <p>Dear <strong>${escapeHtml(input.studentName)}</strong>,</p>
      <p>Congratulations on your admission to <strong>HIGHTECH INTERNATIONAL COLLEGE</strong>. Your student registration number has been allocated so you can activate your portal and complete enrolment onboarding.</p>
      <div style="background:#f4f7fb;border:1px solid #d9e2ec;border-radius:8px;padding:12px 16px;margin:16px 0;">
        <div><strong>Registration Number:</strong> ${escapeHtml(input.registrationNumber)}</div>
        <div><strong>Programme:</strong> ${escapeHtml(input.programmeName)}</div>
      </div>
      <p style="text-align:center;margin:24px 0;">
        <a href="${escapeHtml(input.activationUrl)}" style="display:inline-block;background:#123b68;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:8px;">
          Activate My Account
        </a>
      </p>
      <p style="font-size:12px;color:#486581;">This single-use link expires on <strong>${escapeHtml(expiryLabel)}</strong>. For your security, passwords are never sent via email.</p>
      <p style="font-size:12px;color:#486581;">If the button does not work, copy and paste this link into your browser:<br>${escapeHtml(input.activationUrl)}</p>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;">
      <p style="font-size:12px;color:#627d98;margin:0;">Admissions Office · HIGHTECH INTERNATIONAL COLLEGE</p>
    </div>
  </div>
</body>
</html>`;

  return { subject, text, html };
}
