import crypto from 'node:crypto';
import type { PortalDatabase } from '../../data/store.ts';
import { integrationService } from '../integrations/integration.service.ts';
import { multiProviderEmailService } from '../integrations/email/email.service.ts';
import { multiProviderSmsService } from '../integrations/sms/sms.service.ts';
import { appendAudit, ensureNewspaperSlice } from './newspaper.service.ts';
import { createSignedPublicationLink, ensurePublicationsSlice } from './publications.service.ts';
import type {
  AudienceGroup,
  DistributionCampaign,
  DistributionChannel,
  DistributionDeliveryLog,
  DistributionTemplate,
  NewspaperPublication,
  NewspaperStoreSlice,
} from './newspaper.types.ts';

export interface ChannelReadiness {
  channel: DistributionChannel;
  label: string;
  providerName: string;
  configured: boolean;
  statusNote: string;
  requiredEnvHint: string;
}

export function ensureDistributionSlice(slice: NewspaperStoreSlice) {
  if (!Array.isArray(slice.distributionTemplates)) {
    slice.distributionTemplates = [
      {
        id: 'tpl-newspaper-email',
        name: 'Monthly Newspaper Edition Release',
        channel: 'EMAIL',
        subject: 'New Edition: {{title}} — HIGHTECH TIMES',
        body: 'Dear {{recipient}},\n\nThe latest edition of HIGHTECH TIMES is now available to read online and download as PDF.\n\nRead or download: {{link}}\n\nEditorial Office\nHIGHTECH INTERNATIONAL COLLEGE',
        updatedAt: '2027-01-04T06:00:00.000Z',
      },
      {
        id: 'tpl-circular-sms',
        name: 'Short Publication Notice (SMS / WhatsApp)',
        channel: 'SMS',
        subject: 'College Publication Notice',
        body: 'HIGHTECH: "{{title}}" is now published. View securely here: {{link}}',
        updatedAt: '2027-01-04T06:00:00.000Z',
      },
      {
        id: 'tpl-telegram-post',
        name: 'Telegram Channel Broadcast',
        channel: 'TELEGRAM',
        subject: 'Official Channel Release',
        body: 'HIGHTECH TIMES Release: {{title}}\n\n{{summary}}\n\nRead online: {{link}}',
        updatedAt: '2027-01-04T06:00:00.000Z',
      },
    ];
  }
  if (!Array.isArray(slice.distributionCampaigns)) {
    slice.distributionCampaigns = [];
  }
  if (!Array.isArray(slice.distributionLogs)) {
    slice.distributionLogs = [];
  }
  return {
    templates: slice.distributionTemplates,
    campaigns: slice.distributionCampaigns,
    logs: slice.distributionLogs,
  };
}

export function getChannelReadiness(): ChannelReadiness[] {
  const env = process.env;
  const emailConfigured = Boolean(
    env.RESEND_API_KEY?.trim() ||
      env.BREVO_API_KEY?.trim() ||
      (env.SMTP_HOST?.trim() && env.SMTP_FROM?.trim()),
  );
  const smsConfigured = Boolean(
    env.AT_API_KEY?.trim() ||
      env.AFRICAS_TALKING_API_KEY?.trim() ||
      env.INFOBIP_API_KEY?.trim() ||
      env.TWILIO_AUTH_TOKEN?.trim(),
  );
  const whatsappConfigured = Boolean(
    env.WHATSAPP_ACCESS_TOKEN?.trim() && env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
  );
  const telegramConfigured = Boolean(
    env.TELEGRAM_BOT_TOKEN?.trim() && env.TELEGRAM_CHAT_ID?.trim(),
  );
  const facebookConfigured = Boolean(
    env.META_PAGE_ACCESS_TOKEN?.trim() && env.META_PAGE_ID?.trim(),
  );
  const instagramConfigured = Boolean(
    env.META_PAGE_ACCESS_TOKEN?.trim() && env.META_IG_USER_ID?.trim(),
  );

  return [
    {
      channel: 'EMAIL',
      label: 'Email',
      providerName: 'Resend / Brevo / SMTP',
      configured: emailConfigured,
      statusNote: emailConfigured ? 'Ready to deliver real emails.' : 'Provider configuration required.',
      requiredEnvHint: 'RESEND_API_KEY, BREVO_API_KEY, or SMTP_HOST + SMTP_FROM',
    },
    {
      channel: 'WHATSAPP',
      label: 'WhatsApp',
      providerName: 'WhatsApp Business Cloud API',
      configured: whatsappConfigured,
      statusNote: whatsappConfigured ? 'Ready for opted-in messaging.' : 'Business account credentials required.',
      requiredEnvHint: 'WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID',
    },
    {
      channel: 'TELEGRAM',
      label: 'Telegram',
      providerName: 'Official College Bot API',
      configured: telegramConfigured,
      statusNote: telegramConfigured ? 'Connected to official Telegram channel.' : 'Bot configuration required.',
      requiredEnvHint: 'TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID',
    },
    {
      channel: 'SMS',
      label: 'SMS',
      providerName: "Africa's Talking / Infobip / Twilio",
      configured: smsConfigured,
      statusNote: smsConfigured ? 'Ready to dispatch SMS notices.' : 'API credentials required.',
      requiredEnvHint: 'AFRICAS_TALKING_API_KEY, INFOBIP_API_KEY, or TWILIO_AUTH_TOKEN',
    },
    {
      channel: 'FACEBOOK',
      label: 'Facebook',
      providerName: 'Meta Graph API',
      configured: facebookConfigured,
      statusNote: facebookConfigured ? 'Ready to publish to official page.' : 'Account permissions required.',
      requiredEnvHint: 'META_PAGE_ACCESS_TOKEN + META_PAGE_ID',
    },
    {
      channel: 'INSTAGRAM',
      label: 'Instagram',
      providerName: 'Meta Graph API',
      configured: instagramConfigured,
      statusNote: instagramConfigured ? 'Ready for professional account posts.' : 'Account permissions required.',
      requiredEnvHint: 'META_PAGE_ACCESS_TOKEN + META_IG_USER_ID',
    },
  ];
}

export interface ResolvedAudienceMember {
  label: string;
  email?: string;
  phone?: string;
  group: AudienceGroup;
  consented: boolean;
}

export function getAudienceCounts(db: PortalDatabase): Record<AudienceGroup, number> {
  const slice = ensureNewspaperSlice(db);
  const studentList = Array.isArray((db as { studentAccounts?: unknown[] }).studentAccounts)
    ? ((db as { studentAccounts?: unknown[] }).studentAccounts?.length ?? 0)
    : Array.isArray(db.registrations)
    ? db.registrations.length
    : 0;
  const staffList = Array.isArray(db.staffAccounts) ? db.staffAccounts.length : 0;
  const lecturerCount = Array.isArray(db.staffAccounts)
    ? db.staffAccounts.filter((s) => String((s as { role?: string }).role ?? '').toUpperCase() === 'LECTURER').length
    : 0;
  const parentCount = Array.isArray(db.parentPortal?.linkRequests)
    ? db.parentPortal.linkRequests.filter((l) => l.status === 'APPROVED').length
    : 0;
  const applicantCount = Array.isArray(db.admissionApplications)
    ? db.admissionApplications.length
    : 0;

  return {
    STUDENTS: studentList,
    PARENTS: parentCount,
    LECTURERS: lecturerCount,
    STAFF: staffList,
    ALUMNI: 0,
    APPLICANTS: applicantCount,
    PUBLIC_SUBSCRIBERS: slice.subscribers.filter((s) => s.active).length,
  };
}

export function resolveAudienceRecipients(db: PortalDatabase, groups: AudienceGroup[]): ResolvedAudienceMember[] {
  const slice = ensureNewspaperSlice(db);
  const recipients: ResolvedAudienceMember[] = [];
  const seenEmails = new Set<string>();
  const seenPhones = new Set<string>();

  const pushUnique = (member: ResolvedAudienceMember) => {
    const emailKey = member.email?.trim().toLowerCase();
    const phoneKey = member.phone?.replace(/\s+/g, '');
    if (emailKey && seenEmails.has(emailKey)) return;
    if (!emailKey && phoneKey && seenPhones.has(phoneKey)) return;
    if (emailKey) seenEmails.add(emailKey);
    if (phoneKey) seenPhones.add(phoneKey);
    recipients.push(member);
  };

  for (const group of groups) {
    if (group === 'PUBLIC_SUBSCRIBERS') {
      for (const sub of slice.subscribers) {
        if (!sub.active) continue;
        pushUnique({ label: sub.name || sub.email, email: sub.email, group, consented: true });
      }
    } else if (group === 'STAFF' || group === 'LECTURERS') {
      for (const st of db.staffAccounts ?? []) {
        const s = st as { fullName?: string; email?: string; phone?: string; role?: string };
        if (group === 'LECTURERS' && String(s.role ?? '').toUpperCase() !== 'LECTURER') continue;
        if (!s.email && !s.phone) continue;
        pushUnique({ label: s.fullName || s.email || 'Staff Member', email: s.email, phone: s.phone, group, consented: true });
      }
    } else if (group === 'STUDENTS') {
      for (const reg of db.registrations ?? []) {
        const r = reg as { fullName?: string; email?: string; phone?: string; recipientName?: string };
        if (!r.email && !r.phone) continue;
        pushUnique({ label: r.fullName || r.recipientName || 'Student', email: r.email, phone: r.phone, group, consented: true });
      }
    } else if (group === 'APPLICANTS') {
      for (const app of db.admissionApplications ?? []) {
        const a = app as { fullName?: string; email?: string; phone?: string; applicantName?: string };
        if (!a.email && !a.phone) continue;
        pushUnique({ label: a.fullName || a.applicantName || 'Applicant', email: a.email, phone: a.phone, group, consented: true });
      }
    }
  }

  return recipients;
}

export function validateCampaignAudienceSecurity(
  publication: NewspaperPublication | undefined,
  channels: DistributionChannel[],
  audiences: AudienceGroup[],
): { ok: true } | { ok: false; error: string } {
  if (!publication) return { ok: true };

  // Hard security rule: Internal / non-public documents MUST NEVER go to public audiences or social media.
  if (publication.visibility !== 'PUBLIC') {
    const publicAudiences: AudienceGroup[] = ['PUBLIC_SUBSCRIBERS', 'APPLICANTS'];
    const blockedAudience = audiences.find((a) => publicAudiences.includes(a));
    if (blockedAudience) {
      return {
        ok: false,
        error: `Security restriction: ${publication.visibility} document "${publication.title}" cannot be distributed to ${blockedAudience}.`,
      };
    }
    const publicSocial: DistributionChannel[] = ['FACEBOOK', 'INSTAGRAM', 'TELEGRAM'];
    const blockedChannel = channels.find((c) => publicSocial.includes(c));
    if (blockedChannel) {
      return {
        ok: false,
        error: `Security restriction: ${publication.visibility} document "${publication.title}" cannot be published to ${blockedChannel}.`,
      };
    }
  }

  if (publication.status !== 'APPROVED' && publication.status !== 'PUBLISHED') {
    return {
      ok: false,
      error: `Only APPROVED or PUBLISHED documents can be distributed. Current status: ${publication.status}.`,
    };
  }

  return { ok: true };
}

export function createCampaignDraft(params: {
  db: PortalDatabase;
  title: string;
  publicationId?: string;
  editionId?: string;
  channels: DistributionChannel[];
  audiences: AudienceGroup[];
  subject: string;
  messageBody: string;
  includeSecureLink: boolean;
  includePdfAttachment: boolean;
  scheduledAt?: string | null;
  actor: { id: string; name: string };
}): { ok: true; campaign: DistributionCampaign } | { ok: false; status: number; error: string } {
  const slice = ensureNewspaperSlice(params.db);
  const { campaigns } = ensureDistributionSlice(slice);
  const pubs = ensurePublicationsSlice(slice);

  if (params.channels.length === 0) {
    return { ok: false, status: 400, error: 'Select at least one distribution channel.' };
  }
  if (params.audiences.length === 0) {
    return { ok: false, status: 400, error: 'Select at least one target audience.' };
  }

  const pub = params.publicationId ? pubs.find((p) => p.id === params.publicationId) : undefined;
  if (params.publicationId && !pub) {
    return { ok: false, status: 404, error: 'Linked publication not found.' };
  }

  const secCheck = validateCampaignAudienceSecurity(pub, params.channels, params.audiences);
  if (!secCheck.ok) {
    return { ok: false, status: 403, error: secCheck.error };
  }

  const recipients = resolveAudienceRecipients(params.db, params.audiences);
  const now = new Date().toISOString();
  const idempotencyKey = crypto
    .createHash('sha256')
    .update(`${params.publicationId ?? ''}|${params.subject}|${params.channels.sort().join(',')}|${params.audiences.sort().join(',')}|${now.slice(0, 10)}`)
    .digest('hex')
    .slice(0, 16);

  const duplicate = campaigns.find((c) => c.idempotencyKey === idempotencyKey && c.status === 'COMPLETED');
  if (duplicate) {
    return {
      ok: false,
      status: 409,
      error: 'Duplicate-send protection: an identical campaign was already completed today.',
    };
  }

  const campaign: DistributionCampaign = {
    id: `cmp-${crypto.randomUUID().slice(0, 8)}`,
    title: params.title.trim().slice(0, 160),
    publicationId: params.publicationId,
    editionId: params.editionId,
    channels: Array.from(new Set(params.channels)),
    audiences: Array.from(new Set(params.audiences)),
    subject: params.subject.trim().slice(0, 200),
    messageBody: params.messageBody.trim().slice(0, 4000),
    includeSecureLink: Boolean(params.includeSecureLink),
    includePdfAttachment: Boolean(params.includePdfAttachment),
    status: 'PENDING_APPROVAL',
    scheduledAt: params.scheduledAt || null,
    createdBy: params.actor.name,
    idempotencyKey,
    recipientCount: recipients.length,
    deliveredCount: 0,
    failedCount: 0,
    notConfiguredCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  campaigns.unshift(campaign);
  appendAudit(slice, {
    actorId: params.actor.id,
    actorName: params.actor.name,
    action: 'CAMPAIGN_CREATED',
    entityType: 'CAMPAIGN',
    entityId: campaign.id,
    summary: `Created distribution campaign "${campaign.title}" targeting ${recipients.length} recipients across ${campaign.channels.join(', ')}.`,
  });

  return { ok: true, campaign };
}

async function dispatchTelegram(text: string): Promise<{ status: 'SENT' | 'FAILED' | 'PROVIDER_NOT_CONFIGURED'; externalMessageId?: string; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) {
    return { status: 'PROVIDER_NOT_CONFIGURED', error: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not configured.' };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: false }),
    });
    const json = (await res.json()) as { ok?: boolean; result?: { message_id?: number }; description?: string };
    if (!res.ok || !json.ok) {
      return { status: 'FAILED', error: json.description || `Telegram HTTP ${res.status}` };
    }
    return { status: 'SENT', externalMessageId: String(json.result?.message_id ?? '') };
  } catch (err) {
    return { status: 'FAILED', error: err instanceof Error ? err.message : 'Telegram network error' };
  }
}

async function dispatchWhatsApp(toPhone: string, text: string): Promise<{ status: 'SENT' | 'FAILED' | 'PROVIDER_NOT_CONFIGURED'; externalMessageId?: string; error?: string }> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneNumberId) {
    return { status: 'PROVIDER_NOT_CONFIGURED', error: 'WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID is not configured.' };
  }
  try {
    const normalized = toPhone.replace(/[^0-9]/g, '');
    const res = await fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalized,
        type: 'text',
        text: { body: text },
      }),
    });
    const json = (await res.json()) as { messages?: Array<{ id?: string }>; error?: { message?: string } };
    if (!res.ok) {
      return { status: 'FAILED', error: json.error?.message || `WhatsApp HTTP ${res.status}` };
    }
    return { status: 'SENT', externalMessageId: json.messages?.[0]?.id };
  } catch (err) {
    return { status: 'FAILED', error: err instanceof Error ? err.message : 'WhatsApp network error' };
  }
}

export async function dispatchCampaignNow(
  db: PortalDatabase,
  campaignId: string,
  actor: { id: string; name: string },
  baseUrl = '',
): Promise<{ ok: true; campaign: DistributionCampaign; newLogs: DistributionDeliveryLog[] } | { ok: false; status: number; error: string }> {
  const slice = ensureNewspaperSlice(db);
  const { campaigns, logs } = ensureDistributionSlice(slice);
  const pubs = ensurePublicationsSlice(slice);
  const campaign = campaigns.find((c) => c.id === campaignId);
  if (!campaign) {
    return { ok: false, status: 404, error: 'Campaign not found.' };
  }
  if (campaign.status !== 'APPROVED' && campaign.status !== 'PARTIAL_FAILURE' && campaign.status !== 'FAILED') {
    return { ok: false, status: 409, error: `Campaign must be APPROVED before sending (current status: ${campaign.status}).` };
  }

  const pub = campaign.publicationId ? pubs.find((p) => p.id === campaign.publicationId) : undefined;
  const secCheck = validateCampaignAudienceSecurity(pub, campaign.channels, campaign.audiences);
  if (!secCheck.ok) {
    return { ok: false, status: 403, error: secCheck.error };
  }

  const secureLink = pub && campaign.includeSecureLink
    ? `${baseUrl}${createSignedPublicationLink(pub, actor.id, 3600).url}`
    : pub
    ? `${baseUrl}/api/newspaper/public/publications/${encodeURIComponent(pub.id)}/download`
    : `${baseUrl}/news`;

  const recipients = resolveAudienceRecipients(db, campaign.audiences);
  const integrationCfg = integrationService.getConfig();
  const newLogs: DistributionDeliveryLog[] = [];
  const now = new Date().toISOString();

  const renderMessage = (recipientName: string) =>
    campaign.messageBody
      .replace(/\{\{title\}\}/g, pub?.title ?? campaign.title)
      .replace(/\{\{recipient\}\}/g, recipientName)
      .replace(/\{\{summary\}\}/g, pub?.description ?? '')
      .replace(/\{\{link\}\}/g, secureLink);

  for (const channel of campaign.channels) {
    if (channel === 'TELEGRAM') {
      const outcome = await dispatchTelegram(renderMessage('Community'));
      newLogs.push({
        id: `dlog-${crypto.randomUUID().slice(0, 8)}`,
        campaignId: campaign.id,
        channel,
        recipientLabel: 'Official College Telegram Channel',
        recipientTarget: process.env.TELEGRAM_CHAT_ID ? 'Configured Channel' : 'Unconfigured',
        status: outcome.status,
        provider: 'Telegram Bot API',
        externalMessageId: outcome.externalMessageId,
        error: outcome.error,
        attemptedAt: now,
      });
    } else if (channel === 'FACEBOOK' || channel === 'INSTAGRAM') {
      const configured = channel === 'FACEBOOK'
        ? Boolean(process.env.META_PAGE_ACCESS_TOKEN?.trim() && process.env.META_PAGE_ID?.trim())
        : Boolean(process.env.META_PAGE_ACCESS_TOKEN?.trim() && process.env.META_IG_USER_ID?.trim());
      newLogs.push({
        id: `dlog-${crypto.randomUUID().slice(0, 8)}`,
        campaignId: campaign.id,
        channel,
        recipientLabel: channel === 'FACEBOOK' ? 'Official Facebook Page' : 'Official Instagram Account',
        recipientTarget: configured ? 'Configured Meta Page' : 'Unconfigured',
        status: configured ? 'QUEUED' : 'PROVIDER_NOT_CONFIGURED',
        provider: 'Meta Graph API',
        error: configured ? undefined : `Meta ${channel} credentials are not configured in server environment.`,
        attemptedAt: now,
      });
    } else if (channel === 'EMAIL') {
      const targets = recipients.filter((r) => r.email && r.consented);
      if (targets.length === 0) {
        newLogs.push({
          id: `dlog-${crypto.randomUUID().slice(0, 8)}`,
          campaignId: campaign.id,
          channel,
          recipientLabel: 'Selected Audience',
          recipientTarget: 'No eligible email addresses',
          status: 'SKIPPED_NO_CONSENT',
          provider: integrationCfg.email.primary,
          error: 'No opted-in recipients with email addresses were found.',
          attemptedAt: now,
        });
      } else {
        for (const recipient of targets.slice(0, 50)) {
          const res = await multiProviderEmailService.send(
            {
              to: recipient.email!,
              subject: campaign.subject.replace(/\{\{title\}\}/g, pub?.title ?? campaign.title),
              text: renderMessage(recipient.label),
            },
            integrationCfg.email,
          );
          const unconfigured = res.error?.includes('No enabled email provider is configured');
          newLogs.push({
            id: `dlog-${crypto.randomUUID().slice(0, 8)}`,
            campaignId: campaign.id,
            channel,
            recipientLabel: recipient.label,
            recipientTarget: recipient.email!,
            status: res.status === 'SENT' ? 'SENT' : unconfigured ? 'PROVIDER_NOT_CONFIGURED' : 'FAILED',
            provider: res.provider,
            externalMessageId: res.messageId,
            error: res.error,
            attemptedAt: now,
          });
        }
      }
    } else if (channel === 'SMS') {
      const targets = recipients.filter((r) => r.phone && r.consented);
      if (targets.length === 0) {
        newLogs.push({
          id: `dlog-${crypto.randomUUID().slice(0, 8)}`,
          campaignId: campaign.id,
          channel,
          recipientLabel: 'Selected Audience',
          recipientTarget: 'No eligible phone numbers',
          status: 'SKIPPED_NO_CONSENT',
          provider: integrationCfg.sms.primary,
          error: 'No opted-in recipients with phone numbers were found.',
          attemptedAt: now,
        });
      } else {
        for (const recipient of targets.slice(0, 50)) {
          const res = await multiProviderSmsService.send(
            {
              to: recipient.phone!,
              message: renderMessage(recipient.label),
            },
            integrationCfg.sms,
          );
          const unconfigured = res.error?.includes('No enabled SMS provider is configured');
          newLogs.push({
            id: `dlog-${crypto.randomUUID().slice(0, 8)}`,
            campaignId: campaign.id,
            channel,
            recipientLabel: recipient.label,
            recipientTarget: recipient.phone!,
            status: res.status === 'SENT' || res.status === 'QUEUED' ? res.status : unconfigured ? 'PROVIDER_NOT_CONFIGURED' : 'FAILED',
            provider: res.provider,
            externalMessageId: res.messageId,
            error: res.error,
            attemptedAt: now,
          });
        }
      }
    } else if (channel === 'WHATSAPP') {
      const targets = recipients.filter((r) => r.phone && r.consented);
      if (targets.length === 0) {
        newLogs.push({
          id: `dlog-${crypto.randomUUID().slice(0, 8)}`,
          campaignId: campaign.id,
          channel,
          recipientLabel: 'Selected Audience',
          recipientTarget: 'No eligible phone numbers',
          status: 'SKIPPED_NO_CONSENT',
          provider: 'WhatsApp Business Cloud API',
          error: 'No opted-in recipients with WhatsApp numbers were found.',
          attemptedAt: now,
        });
      } else {
        for (const recipient of targets.slice(0, 50)) {
          const outcome = await dispatchWhatsApp(recipient.phone!, renderMessage(recipient.label));
          newLogs.push({
            id: `dlog-${crypto.randomUUID().slice(0, 8)}`,
            campaignId: campaign.id,
            channel,
            recipientLabel: recipient.label,
            recipientTarget: recipient.phone!,
            status: outcome.status,
            provider: 'WhatsApp Business Cloud API',
            externalMessageId: outcome.externalMessageId,
            error: outcome.error,
            attemptedAt: now,
          });
        }
      }
    }
  }

  logs.unshift(...newLogs);
  if (logs.length > 500) logs.length = 500;

  const sentCount = newLogs.filter((l) => l.status === 'SENT' || l.status === 'QUEUED').length;
  const failedCount = newLogs.filter((l) => l.status === 'FAILED').length;
  const unconfiguredCount = newLogs.filter((l) => l.status === 'PROVIDER_NOT_CONFIGURED').length;

  campaign.deliveredCount = sentCount;
  campaign.failedCount = failedCount;
  campaign.notConfiguredCount = unconfiguredCount;
  campaign.sentAt = now;
  campaign.updatedAt = now;
  campaign.status =
    sentCount > 0 && failedCount === 0 && unconfiguredCount === 0
      ? 'COMPLETED'
      : sentCount > 0
      ? 'PARTIAL_FAILURE'
      : 'FAILED';

  appendAudit(slice, {
    actorId: actor.id,
    actorName: actor.name,
    action: 'CAMPAIGN_DISPATCHED',
    entityType: 'CAMPAIGN',
    entityId: campaign.id,
    summary: `Dispatched campaign "${campaign.title}": ${sentCount} sent/queued, ${failedCount} failed, ${unconfiguredCount} awaiting provider setup.`,
  });

  return { ok: true, campaign, newLogs };
}

export function saveDistributionTemplate(
  slice: NewspaperStoreSlice,
  input: Omit<DistributionTemplate, 'id' | 'updatedAt'> & { id?: string },
): DistributionTemplate {
  const { templates } = ensureDistributionSlice(slice);
  const now = new Date().toISOString();
  if (input.id) {
    const existing = templates.find((t) => t.id === input.id);
    if (existing) {
      existing.name = input.name.trim().slice(0, 100);
      existing.channel = input.channel;
      existing.subject = input.subject.trim().slice(0, 200);
      existing.body = input.body.trim().slice(0, 4000);
      existing.updatedAt = now;
      return existing;
    }
  }
  const tpl: DistributionTemplate = {
    id: `tpl-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name.trim().slice(0, 100),
    channel: input.channel,
    subject: input.subject.trim().slice(0, 200),
    body: input.body.trim().slice(0, 4000),
    updatedAt: now,
  };
  templates.unshift(tpl);
  return tpl;
}
