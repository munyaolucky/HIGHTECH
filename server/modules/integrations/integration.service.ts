import crypto from 'node:crypto';
import net from 'node:net';
import { getDb, saveDb } from '../../data/store.ts';
import {
  EMAIL_PROVIDER_LIST,
  PAYMENT_PROVIDER_LIST,
  PROVIDER_CATALOG,
  SCANNER_PROVIDER_LIST,
  SMS_PROVIDER_LIST,
  createDefaultIntegrationConfig,
  isSafeExternalHttpsUrl,
  type AnyIntegrationProvider,
  type EmailProvider,
  type IntegrationAuditEvent,
  type IntegrationDomain,
  type IntegrationRegistryConfig,
  type PaymentProvider,
  type ProviderStatusView,
  type ScannerProvider,
  type SmsProvider,
} from './integration.types.ts';

function isEnvSet(env: NodeJS.ProcessEnv, key: string): boolean {
  return Boolean((env[key] ?? '').trim());
}

function normalizeConfig(raw?: Partial<IntegrationRegistryConfig>): IntegrationRegistryConfig {
  const defaults = createDefaultIntegrationConfig();
  if (!raw || typeof raw !== 'object') return defaults;

  const sanitizeList = <T extends string>(
    list: unknown,
    allowed: readonly T[],
    fallback: T[]
  ): T[] => {
    if (!Array.isArray(list)) return fallback;
    const filtered = list.filter((item): item is T => allowed.includes(item as T));
    return filtered.length > 0 ? Array.from(new Set(filtered)) : fallback;
  };

  const paymentsEnabled = sanitizeList<PaymentProvider>(
    raw.payments?.enabled,
    PAYMENT_PROVIDER_LIST,
    defaults.payments.enabled
  );
  const paymentsPrimary = PAYMENT_PROVIDER_LIST.includes(raw.payments?.primary as PaymentProvider)
    ? (raw.payments!.primary as PaymentProvider)
    : paymentsEnabled[0];
  if (!paymentsEnabled.includes(paymentsPrimary)) paymentsEnabled.unshift(paymentsPrimary);

  const emailEnabled = sanitizeList<EmailProvider>(
    raw.email?.enabled,
    EMAIL_PROVIDER_LIST,
    defaults.email.enabled
  );
  const emailPrimary = EMAIL_PROVIDER_LIST.includes(raw.email?.primary as EmailProvider)
    ? (raw.email!.primary as EmailProvider)
    : emailEnabled[0];
  if (!emailEnabled.includes(emailPrimary)) emailEnabled.unshift(emailPrimary);

  const smsEnabled = sanitizeList<SmsProvider>(
    raw.sms?.enabled,
    SMS_PROVIDER_LIST,
    defaults.sms.enabled
  );
  const smsPrimary = SMS_PROVIDER_LIST.includes(raw.sms?.primary as SmsProvider)
    ? (raw.sms!.primary as SmsProvider)
    : smsEnabled[0];
  if (!smsEnabled.includes(smsPrimary)) smsEnabled.unshift(smsPrimary);

  const securityEnabled = sanitizeList<ScannerProvider>(
    raw.security?.enabled,
    SCANNER_PROVIDER_LIST,
    defaults.security.enabled
  );
  const securityPrimary = SCANNER_PROVIDER_LIST.includes(raw.security?.primary as ScannerProvider)
    ? (raw.security!.primary as ScannerProvider)
    : securityEnabled[0];
  if (!securityEnabled.includes(securityPrimary)) securityEnabled.unshift(securityPrimary);

  return {
    payments: {
      primary: paymentsPrimary,
      enabled: paymentsEnabled,
      // Payment failover is locked off to prevent duplicate charges/STK prompts.
      automaticFailover: false,
    },
    email: {
      primary: emailPrimary,
      enabled: emailEnabled,
      automaticFailover:
        typeof raw.email?.automaticFailover === 'boolean'
          ? raw.email.automaticFailover
          : defaults.email.automaticFailover,
    },
    sms: {
      primary: smsPrimary,
      enabled: smsEnabled,
      automaticFailover:
        typeof raw.sms?.automaticFailover === 'boolean'
          ? raw.sms.automaticFailover
          : defaults.sms.automaticFailover,
    },
    security: {
      primary: securityPrimary,
      enabled: securityEnabled,
      requireMultipleScans: Boolean(raw.security?.requireMultipleScans),
    },
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : defaults.updatedAt,
    updatedByName: raw.updatedByName,
  };
}

function appendAudit(
  event: Omit<IntegrationAuditEvent, 'id' | 'createdAt'>
): IntegrationAuditEvent {
  const db = getDb();
  if (!Array.isArray(db.integrationAuditLogs)) {
    db.integrationAuditLogs = [];
  }
  const entry: IntegrationAuditEvent = {
    ...event,
    id: `intlog-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
  };
  db.integrationAuditLogs.unshift(entry);
  if (db.integrationAuditLogs.length > 200) {
    db.integrationAuditLogs.length = 200;
  }
  return entry;
}

function pingTcp(host: string, port: number, timeoutMs = 2500): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: timeoutMs });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

export const integrationService = {
  getConfig(): IntegrationRegistryConfig {
    const db = getDb();
    const normalized = normalizeConfig(db.integrations);
    return normalized;
  },

  getProviderStatuses(
    env: NodeJS.ProcessEnv = process.env,
    config?: IntegrationRegistryConfig
  ): ProviderStatusView[] {
    const resolvedConfig = config ?? this.getConfig();
    return PROVIDER_CATALOG.map((meta) => {
      const missingEnvVars = meta.requiredEnvVars.filter((key) => !isEnvSet(env, key));
      const domainCfg = resolvedConfig[meta.domain];
      const enabled = (domainCfg.enabled as string[]).includes(meta.id);
      const isPrimary = domainCfg.primary === meta.id;
      const configured = meta.requiredEnvVars.length === 0 ? false : missingEnvVars.length === 0;
      return {
        ...meta,
        configured,
        missingEnvVars,
        enabled,
        isPrimary,
      };
    });
  },

  getStatusSnapshot(env: NodeJS.ProcessEnv = process.env) {
    const config = this.getConfig();
    const providers = this.getProviderStatuses(env, config);
    const db = getDb();
    const logs = Array.isArray(db.integrationAuditLogs) ? db.integrationAuditLogs.slice(0, 40) : [];

    const summarizeDomain = (domain: IntegrationDomain) => {
      const items = providers.filter((p) => p.domain === domain);
      const configuredCount = items.filter((p) => p.configured).length;
      const primaryItem = items.find((p) => p.isPrimary);
      return {
        domain,
        primary: config[domain].primary,
        primaryConfigured: Boolean(primaryItem?.configured),
        configuredCount,
        enabledCount: items.filter((p) => p.enabled).length,
      };
    };

    return {
      config,
      providers,
      domains: {
        payments: summarizeDomain('payments'),
        email: summarizeDomain('email'),
        sms: summarizeDomain('sms'),
        security: summarizeDomain('security'),
      },
      logs,
    };
  },

  updateConfig(
    patch: Partial<IntegrationRegistryConfig>,
    actorName: string
  ): IntegrationRegistryConfig {
    const db = getDb();
    const current = this.getConfig();
    const merged = normalizeConfig({
      payments: patch.payments ? { ...current.payments, ...patch.payments } : current.payments,
      email: patch.email ? { ...current.email, ...patch.email } : current.email,
      sms: patch.sms ? { ...current.sms, ...patch.sms } : current.sms,
      security: patch.security ? { ...current.security, ...patch.security } : current.security,
      updatedAt: new Date().toISOString(),
      updatedByName: actorName,
    });
    db.integrations = merged;
    appendAudit({
      domain: patch.payments
        ? 'payments'
        : patch.email
        ? 'email'
        : patch.sms
        ? 'sms'
        : 'security',
      provider: patch.payments
        ? merged.payments.primary
        : patch.email
        ? merged.email.primary
        : patch.sms
        ? merged.sms.primary
        : merged.security.primary,
      action: 'CONFIG_UPDATED',
      status: 'OK',
      summary: `Updated integration registry (Payments: ${merged.payments.primary}, Email: ${merged.email.primary}, SMS: ${merged.sms.primary}, Security: ${merged.security.primary}).`,
      actorName,
    });
    saveDb(db);
    return merged;
  },

  async testProvider(
    domain: IntegrationDomain,
    provider: AnyIntegrationProvider,
    actorName: string,
    env: NodeJS.ProcessEnv = process.env
  ): Promise<{ ok: boolean; status: 'OK' | 'WARN' | 'FAILED'; message: string }> {
    const meta = PROVIDER_CATALOG.find((p) => p.domain === domain && p.id === provider);
    if (!meta) {
      return { ok: false, status: 'FAILED', message: `Unknown provider "${provider}" for ${domain}.` };
    }

    if (!meta.implemented) {
      const msg = `${meta.label} is registered in the catalog but its adapter is not enabled yet.`;
      appendAudit({ domain, provider, action: 'PROVIDER_TESTED', status: 'WARN', summary: msg, actorName });
      saveDb(getDb());
      return { ok: false, status: 'WARN', message: msg };
    }

    const missing = meta.requiredEnvVars.filter((k) => !isEnvSet(env, k));
    if (missing.length > 0) {
      const msg = `Missing server environment variable(s): ${missing.join(', ')}.`;
      appendAudit({ domain, provider, action: 'PROVIDER_TESTED', status: 'WARN', summary: msg, actorName });
      saveDb(getDb());
      return { ok: false, status: 'WARN', message: msg };
    }

    if (provider === 'INFOBIP') {
      const base = (env.INFOBIP_BASE_URL ?? '').trim();
      if (!isSafeExternalHttpsUrl(base)) {
        const msg = 'INFOBIP_BASE_URL must be a public https:// URL.';
        appendAudit({ domain, provider, action: 'PROVIDER_TESTED', status: 'FAILED', summary: msg, actorName });
        saveDb(getDb());
        return { ok: false, status: 'FAILED', message: msg };
      }
    }

    if (provider === 'OPSWAT' && env.OPSWAT_BASE_URL) {
      if (!isSafeExternalHttpsUrl(env.OPSWAT_BASE_URL)) {
        const msg = 'OPSWAT_BASE_URL must be a public https:// URL.';
        appendAudit({ domain, provider, action: 'PROVIDER_TESTED', status: 'FAILED', summary: msg, actorName });
        saveDb(getDb());
        return { ok: false, status: 'FAILED', message: msg };
      }
    }

    if (provider === 'CLAMAV') {
      const host = (env.CLAMAV_HOST ?? '').trim();
      const port = Number(env.CLAMAV_PORT || 3310);
      const reachable = await pingTcp(host, port);
      const msg = reachable
        ? `ClamAV daemon is reachable at ${host}:${port}.`
        : `ClamAV daemon could not be reached at ${host}:${port}.`;
      appendAudit({
        domain,
        provider,
        action: 'PROVIDER_TESTED',
        status: reachable ? 'OK' : 'FAILED',
        summary: msg,
        actorName,
      });
      saveDb(getDb());
      return { ok: reachable, status: reachable ? 'OK' : 'FAILED', message: msg };
    }

    const msg = `${meta.label} credentials are present on the server and ready for use.`;
    appendAudit({ domain, provider, action: 'PROVIDER_TESTED', status: 'OK', summary: msg, actorName });
    saveDb(getDb());
    return { ok: true, status: 'OK', message: msg };
  },

  listLogs(limit = 50): IntegrationAuditEvent[] {
    const db = getDb();
    return Array.isArray(db.integrationAuditLogs)
      ? db.integrationAuditLogs.slice(0, Math.min(200, Math.max(1, limit)))
      : [];
  },
};
