import crypto from 'node:crypto';
import type { EmailLogEntry } from '../src/shared/types';
import { getVault, saveVault } from './vault';

export interface EmailSendResult {
  delivered: boolean;
  status: 'sent' | 'failed' | 'skipped_unconfigured';
  provider: 'resend' | 'none';
  messageId?: string;
  reason?: string;
  logId: string;
}

export function getEmailProviderConfig() {
  const apiKey = (process.env.RESEND_API_KEY ?? '').trim();
  const from = (process.env.EMAIL_FROM ?? '').trim();
  const appUrl = (process.env.APP_URL ?? '').trim().replace(/\/$/, '');
  return {
    configured: Boolean(apiKey && from),
    apiKey,
    from,
    appUrl,
    provider: apiKey && from ? ('resend' as const) : ('none' as const),
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderBrandedEmailLayout(params: {
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
  supportEmail: string;
}): string {
  const safeHeading = escapeHtml(params.heading);
  const safeSupport = escapeHtml(params.supportEmail);
  const ctaBlock =
    params.ctaLabel && params.ctaUrl && /^https?:\/\//i.test(params.ctaUrl)
      ? `
        <tr>
          <td style="padding: 8px 0 24px 0;">
            <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:linear-gradient(135deg,#287BFF,#00D9FF);color:#040914;font-weight:700;font-size:14px;text-decoration:none;letter-spacing:0.02em;">
              ${escapeHtml(params.ctaLabel)}
            </a>
          </td>
        </tr>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>${safeHeading}</title>
</head>
<body style="margin:0;padding:0;background-color:#070B14;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#F1F6FF;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#070B14;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#0B1220;border:1px solid #1B3656;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;background:linear-gradient(135deg,#0B162C 0%,#0E1F3A 100%);border-bottom:1px solid rgba(0,217,255,0.28);">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display:inline-block;font-size:20px;font-weight:800;letter-spacing:0.18em;color:#F1F6FF;">SYNVORA</span>
                    <div style="font-size:10px;letter-spacing:0.22em;color:#00D9FF;text-transform:uppercase;margin-top:4px;">One Platform. Complete Control.</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 16px 28px;">
              <h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.3;color:#F1F6FF;font-weight:700;">${safeHeading}</h1>
              <div style="font-size:14px;line-height:1.65;color:#CBD8EB;">
                ${params.bodyHtml}
              </div>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:16px;">
                ${ctaBlock}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px;background-color:#070D19;border-top:1px solid #1B3656;font-size:12px;line-height:1.5;color:#91A4BD;">
              ${params.footerNote ? `<p style="margin:0 0 8px 0;">${escapeHtml(params.footerNote)}</p>` : ''}
              <p style="margin:0 0 6px 0;">Need assistance? Contact official support: <a href="mailto:${safeSupport}" style="color:#00D9FF;text-decoration:none;">${safeSupport}</a></p>
              <p style="margin:0;color:#647896;">&copy; 2026 JAVENTRA Enterprises. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function recordEmailLog(entry: Omit<EmailLogEntry, 'id' | 'createdAt'>): EmailLogEntry {
  const vault = getVault();
  const record: EmailLogEntry = {
    id: `eml-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  };
  if (!Array.isArray(vault.emailLogs)) vault.emailLogs = [];
  vault.emailLogs.unshift(record);
  if (vault.emailLogs.length > 300) {
    vault.emailLogs = vault.emailLogs.slice(0, 300);
  }
  saveVault();
  return record;
}

export async function sendBrandedEmail(params: {
  eventType: EmailLogEntry['eventType'];
  to: string;
  subject: string;
  heading: string;
  bodyHtml: string;
  text: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): Promise<EmailSendResult> {
  const cfg = getEmailProviderConfig();
  const vault = getVault();
  const supportEmail = vault.meta.platformConfig.supportEmail || 'support@synvora.io';

  if (!cfg.configured) {
    const log = recordEmailLog({
      eventType: params.eventType,
      to: params.to,
      subject: params.subject,
      status: 'skipped_unconfigured',
      provider: 'none',
      error: 'Email delivery provider is not configured (set RESEND_API_KEY and EMAIL_FROM in environment secrets).',
    });
    return {
      delivered: false,
      status: 'skipped_unconfigured',
      provider: 'none',
      reason: 'Email delivery is not yet configured on this server (RESEND_API_KEY and EMAIL_FROM required).',
      logId: log.id,
    };
  }

  const html = renderBrandedEmailLayout({
    heading: params.heading,
    bodyHtml: params.bodyHtml,
    ctaLabel: params.ctaLabel,
    ctaUrl: params.ctaUrl,
    footerNote: params.footerNote,
    supportEmail,
  });

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cfg.from,
        to: [params.to],
        subject: params.subject,
        html,
        text: params.text,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      const reason = `Provider rejected email request (HTTP ${response.status}).`;
      const log = recordEmailLog({
        eventType: params.eventType,
        to: params.to,
        subject: params.subject,
        status: 'failed',
        provider: 'resend',
        error: errBody.slice(0, 220) || reason,
      });
      return { delivered: false, status: 'failed', provider: 'resend', reason, logId: log.id };
    }

    const payload = (await response.json().catch(() => ({}))) as { id?: string };
    const log = recordEmailLog({
      eventType: params.eventType,
      to: params.to,
      subject: params.subject,
      status: 'sent',
      provider: 'resend',
      providerMessageId: payload.id,
    });
    return {
      delivered: true,
      status: 'sent',
      provider: 'resend',
      messageId: payload.id,
      logId: log.id,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error sending email';
    const log = recordEmailLog({
      eventType: params.eventType,
      to: params.to,
      subject: params.subject,
      status: 'failed',
      provider: 'resend',
      error: message.slice(0, 220),
    });
    return {
      delivered: false,
      status: 'failed',
      provider: 'resend',
      reason: 'Could not reach the email delivery service.',
      logId: log.id,
    };
  }
}

export async function sendWelcomeEmail(params: {
  userName: string;
  verifiedEmail: string;
  accountType: string;
  institutionName?: string;
}): Promise<EmailSendResult> {
  const cfg = getEmailProviderConfig();
  const instLine = params.institutionName ? params.institutionName : 'SYNVORA Platform';
  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Hello ${escapeHtml(params.userName)},</p>
    <p style="margin:0 0 12px 0;">Welcome to SYNVORA!</p>
    <p style="margin:0 0 12px 0;">We're delighted to have you join our growing community.</p>
    <p style="margin:0 0 12px 0;">Your account has been successfully created, and you're now part of a smarter, more connected institutional management experience.</p>
    <p style="margin:0 0 12px 0;">SYNVORA is designed to simplify everyday operations, organize institutional information, improve communication, and help institutions manage their activities more efficiently.</p>
    <p style="margin:0 0 16px 0;">With SYNVORA, you can explore the tools and features available to your account and make your institutional workflow more organized and productive.</p>
    <div style="background:#070D19;border:1px solid #1B3656;border-radius:12px;padding:16px;margin:0 0 16px 0;">
      <div style="font-size:11px;letter-spacing:0.14em;color:#00D9FF;text-transform:uppercase;font-weight:700;margin-bottom:8px;">Your Account Details</div>
      <p style="margin:4px 0;"><strong>Name:</strong> ${escapeHtml(params.userName)}</p>
      <p style="margin:4px 0;"><strong>Email:</strong> ${escapeHtml(params.verifiedEmail)}</p>
      <p style="margin:4px 0;"><strong>Account Type:</strong> ${escapeHtml(params.accountType)}</p>
      <p style="margin:4px 0;"><strong>Institution:</strong> ${escapeHtml(instLine)}</p>
    </div>
    <p style="margin:0 0 8px 0;color:#F1F6FF;font-weight:600;">Getting Started:</p>
    <ol style="margin:0 0 16px 0;padding-left:20px;">
      <li>Sign in to your SYNVORA account.</li>
      <li>Complete your profile.</li>
      <li>Explore the features available to your role.</li>
      <li>Configure your preferences.</li>
      <li>Start using SYNVORA.</li>
    </ol>
    <p style="margin:0 0 12px 0;">Your account security is important to us. Never share your password or verification codes with anyone.</p>
    <p style="margin:0 0 12px 0;">If you need assistance, contact our official support team.</p>
    <p style="margin:0 0 12px 0;">Thank you for choosing SYNVORA.</p>
    <p style="margin:0;">Welcome aboard!<br /><strong>The SYNVORA Team</strong><br /><span style="color:#00D9FF;">Intelligence. Organization. Progress.</span></p>
  `;

  const text = [
    `Hello ${params.userName},`,
    '',
    'Welcome to SYNVORA!',
    '',
    "We're delighted to have you join our growing community.",
    '',
    'Your Account Details:',
    `Name: ${params.userName}`,
    `Email: ${params.verifiedEmail}`,
    `Account Type: ${params.accountType}`,
    `Institution: ${instLine}`,
    '',
    'Getting Started:',
    '1. Sign in to your SYNVORA account.',
    '2. Complete your profile.',
    '3. Explore the features available to your role.',
    '4. Configure your preferences.',
    '5. Start using SYNVORA.',
    '',
    'Your account security is important to us. Never share your password or verification codes with anyone.',
    '',
    'The SYNVORA Team',
    'Intelligence. Organization. Progress.',
  ].join('\n');

  return sendBrandedEmail({
    eventType: 'welcome',
    to: params.verifiedEmail,
    subject: 'Welcome to SYNVORA — Your Journey Starts Here!',
    heading: 'Welcome to SYNVORA — Your Journey Starts Here!',
    bodyHtml,
    text,
    ctaLabel: cfg.appUrl ? 'Open SYNVORA' : undefined,
    ctaUrl: cfg.appUrl ? `${cfg.appUrl}/login` : undefined,
  });
}

export async function sendVerificationEmail(params: {
  userName: string;
  to: string;
  verifyUrl: string;
  expiresInHours: number;
}): Promise<EmailSendResult> {
  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Hello ${escapeHtml(params.userName)},</p>
    <p style="margin:0 0 12px 0;">Please verify your email address to activate your SYNVORA account and protect your institutional workspace.</p>
    <p style="margin:0 0 12px 0;">This verification link is single-use and expires in <strong>${params.expiresInHours} hours</strong>.</p>
    <p style="margin:0 0 12px 0;font-size:12px;color:#91A4BD;">If the button below does not work, copy and paste this link into your browser:<br />${escapeHtml(params.verifyUrl)}</p>
  `;
  const text = `Hello ${params.userName},\n\nVerify your SYNVORA email address using this single-use link (expires in ${params.expiresInHours} hours):\n${params.verifyUrl}\n\nIf you did not request this account, you can safely ignore this email.`;
  return sendBrandedEmail({
    eventType: 'email_verification',
    to: params.to,
    subject: 'Verify Your Email Address — SYNVORA',
    heading: 'Verify Your Email Address',
    bodyHtml,
    text,
    ctaLabel: 'Verify Email Address',
    ctaUrl: params.verifyUrl,
    footerNote: 'If you did not create a SYNVORA account, please ignore this email.',
  });
}

export async function sendPasswordResetEmail(params: {
  userName: string;
  to: string;
  resetUrl: string;
  expiresInMinutes: number;
}): Promise<EmailSendResult> {
  const bodyHtml = `
    <p style="margin:0 0 12px 0;">Hello ${escapeHtml(params.userName)},</p>
    <p style="margin:0 0 12px 0;">A password reset was requested for your SYNVORA account. This link is single-use and expires in <strong>${params.expiresInMinutes} minutes</strong>.</p>
    <p style="margin:0 0 12px 0;font-size:12px;color:#91A4BD;">Link: ${escapeHtml(params.resetUrl)}</p>
  `;
  const text = `Hello ${params.userName},\n\nReset your SYNVORA password using this single-use link (expires in ${params.expiresInMinutes} minutes):\n${params.resetUrl}\n\nIf you did not request this reset, ignore this email and your password will remain unchanged.`;
  return sendBrandedEmail({
    eventType: 'password_reset',
    to: params.to,
    subject: 'Password Reset Request — SYNVORA',
    heading: 'Reset Your Password',
    bodyHtml,
    text,
    ctaLabel: 'Reset Password',
    ctaUrl: params.resetUrl,
    footerNote: 'If you did not request a password reset, you can safely ignore this message.',
  });
}

export async function sendInstitutionStatusEmail(params: {
  adminName: string;
  to: string;
  institutionName: string;
  status: 'active' | 'rejected' | 'suspended';
  reason?: string;
}): Promise<EmailSendResult> {
  const cfg = getEmailProviderConfig();
  const isApproved = params.status === 'active';
  const subject = isApproved
    ? `Institution Approved — ${params.institutionName} on SYNVORA`
    : params.status === 'rejected'
    ? `Institution Registration Update — ${params.institutionName}`
    : `Institution Status Notice — ${params.institutionName}`;
  const heading = isApproved
    ? 'Your Institution Is Now Active'
    : params.status === 'rejected'
    ? 'Registration Review Update'
    : 'Institution Temporarily Suspended';
  const detail = isApproved
    ? `${escapeHtml(params.institutionName)} has been reviewed and approved. You can now sign in and configure your institutional workspace.`
    : `${escapeHtml(params.institutionName)} status was updated to <strong>${escapeHtml(params.status)}</strong>.${params.reason ? ` Reason: ${escapeHtml(params.reason)}` : ''}`;

  return sendBrandedEmail({
    eventType: isApproved ? 'institution_approved' : 'institution_rejected',
    to: params.to,
    subject,
    heading,
    bodyHtml: `<p style="margin:0 0 12px 0;">Hello ${escapeHtml(params.adminName)},</p><p style="margin:0;">${detail}</p>`,
    text: `Hello ${params.adminName},\n\n${params.institutionName} status is now: ${params.status}.${params.reason ? ` Reason: ${params.reason}` : ''}`,
    ctaLabel: isApproved && cfg.appUrl ? 'Sign In to SYNVORA' : undefined,
    ctaUrl: isApproved && cfg.appUrl ? `${cfg.appUrl}/login` : undefined,
  });
}
