export type IntegrationDomain = 'payments' | 'email' | 'sms' | 'security';

export type PaymentProvider = 'DARAJA' | 'INTASEND' | 'PESAPAL' | 'FLUTTERWAVE';
export type EmailProvider = 'RESEND' | 'BREVO' | 'SENDGRID' | 'SMTP';
export type SmsProvider = 'INFOBIP' | 'TWILIO' | 'AFRICASTALKING';
export type ScannerProvider = 'CLAMAV' | 'OPSWAT' | 'DEFENDER';

export type AnyIntegrationProvider =
  | PaymentProvider
  | EmailProvider
  | SmsProvider
  | ScannerProvider;

export interface IntegrationDomainConfig<T extends string> {
  primary: T;
  enabled: T[];
  automaticFailover: boolean;
}

export interface SecurityIntegrationConfig {
  primary: ScannerProvider;
  enabled: ScannerProvider[];
  requireMultipleScans: boolean;
}

export interface IntegrationRegistryConfig {
  payments: IntegrationDomainConfig<PaymentProvider>;
  email: IntegrationDomainConfig<EmailProvider>;
  sms: IntegrationDomainConfig<SmsProvider>;
  security: SecurityIntegrationConfig;
  updatedAt: string;
  updatedByName?: string;
}

export interface IntegrationAuditEvent {
  id: string;
  domain: IntegrationDomain;
  provider: string;
  action: 'CONFIG_UPDATED' | 'PROVIDER_TESTED' | 'DISPATCH_SENT' | 'DISPATCH_FAILED' | 'FAILOVER_USED';
  status: 'OK' | 'WARN' | 'FAILED';
  summary: string;
  actorName: string;
  createdAt: string;
}

export interface ProviderMetadata {
  id: AnyIntegrationProvider;
  domain: IntegrationDomain;
  label: string;
  summary: string;
  requiredEnvVars: readonly string[];
  optionalEnvVars?: readonly string[];
  implemented: boolean;
  privacyNote?: string;
}

export interface ProviderStatusView extends ProviderMetadata {
  configured: boolean;
  missingEnvVars: string[];
  enabled: boolean;
  isPrimary: boolean;
}

export const PAYMENT_PROVIDER_LIST: readonly PaymentProvider[] = [
  'DARAJA',
  'INTASEND',
  'PESAPAL',
  'FLUTTERWAVE',
];

export const EMAIL_PROVIDER_LIST: readonly EmailProvider[] = [
  'RESEND',
  'BREVO',
  'SENDGRID',
  'SMTP',
];

export const SMS_PROVIDER_LIST: readonly SmsProvider[] = [
  'INFOBIP',
  'TWILIO',
  'AFRICASTALKING',
];

export const SCANNER_PROVIDER_LIST: readonly ScannerProvider[] = [
  'CLAMAV',
  'OPSWAT',
  'DEFENDER',
];

export const PROVIDER_CATALOG: readonly ProviderMetadata[] = [
  {
    id: 'DARAJA',
    domain: 'payments',
    label: 'Safaricom Daraja (M-Pesa)',
    summary: 'Direct M-Pesa STK Push, Paybill C2B validation/confirmation, and status queries.',
    requiredEnvVars: [
      'MPESA_CONSUMER_KEY',
      'MPESA_CONSUMER_SECRET',
      'MPESA_SHORTCODE',
      'MPESA_PASSKEY',
      'MPESA_CALLBACK_URL',
    ],
    optionalEnvVars: ['MPESA_CALLBACK_SECRET', 'MPESA_ENVIRONMENT'],
    implemented: true,
  },
  {
    id: 'INTASEND',
    domain: 'payments',
    label: 'IntaSend',
    summary: 'Kenyan M-Pesa STK Push, checkout links, and payment collection webhooks.',
    requiredEnvVars: ['INTASEND_SECRET_KEY'],
    optionalEnvVars: ['INTASEND_PUBLISHABLE_KEY', 'INTASEND_WEBHOOK_CHALLENGE'],
    implemented: true,
  },
  {
    id: 'PESAPAL',
    domain: 'payments',
    label: 'Pesapal',
    summary: 'M-Pesa and card payment acceptance with IPN notifications and status checks.',
    requiredEnvVars: ['PESAPAL_CONSUMER_KEY', 'PESAPAL_CONSUMER_SECRET'],
    optionalEnvVars: ['PESAPAL_CALLBACK_URL', 'PESAPAL_IPN_ID', 'PESAPAL_ENVIRONMENT'],
    implemented: true,
  },
  {
    id: 'FLUTTERWAVE',
    domain: 'payments',
    label: 'Flutterwave',
    summary: 'Multi-country card and mobile payment gateway option.',
    requiredEnvVars: ['FLUTTERWAVE_SECRET_KEY'],
    implemented: false,
  },
  {
    id: 'RESEND',
    domain: 'email',
    label: 'Resend',
    summary: 'Transactional email REST API for receipts, admissions, and security alerts.',
    requiredEnvVars: ['RESEND_API_KEY'],
    optionalEnvVars: ['SMTP_FROM'],
    implemented: true,
  },
  {
    id: 'BREVO',
    domain: 'email',
    label: 'Brevo',
    summary: 'Secondary transactional email API for failover and institutional notices.',
    requiredEnvVars: ['BREVO_API_KEY'],
    optionalEnvVars: ['SMTP_FROM'],
    implemented: true,
  },
  {
    id: 'SENDGRID',
    domain: 'email',
    label: 'SendGrid',
    summary: 'High-volume transactional email delivery option.',
    requiredEnvVars: ['SENDGRID_API_KEY'],
    implemented: false,
  },
  {
    id: 'SMTP',
    domain: 'email',
    label: 'SMTP Server',
    summary: 'Standard SMTP relay compatible with Microsoft 365 or institutional mail servers.',
    requiredEnvVars: ['SMTP_HOST'],
    optionalEnvVars: ['SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'],
    implemented: true,
  },
  {
    id: 'INFOBIP',
    domain: 'sms',
    label: 'Infobip',
    summary: 'Global SMS and omnichannel messaging API with delivery reporting.',
    requiredEnvVars: ['INFOBIP_BASE_URL', 'INFOBIP_API_KEY'],
    optionalEnvVars: ['INFOBIP_SENDER_ID'],
    implemented: true,
  },
  {
    id: 'TWILIO',
    domain: 'sms',
    label: 'Twilio',
    summary: 'Programmable SMS API for verification, reminders, and failover delivery.',
    requiredEnvVars: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_PHONE_NUMBER'],
    implemented: true,
  },
  {
    id: 'AFRICASTALKING',
    domain: 'sms',
    label: "Africa's Talking",
    summary: 'Kenyan local SMS gateway with sender ID support and sandbox testing.',
    requiredEnvVars: ['AT_USERNAME', 'AT_API_KEY'],
    optionalEnvVars: ['AT_SENDER_ID'],
    implemented: true,
  },
  {
    id: 'CLAMAV',
    domain: 'security',
    label: 'ClamAV (Local)',
    summary: 'Self-hosted antivirus daemon paired with built-in ZIP, PDF, and Office macro inspection.',
    requiredEnvVars: ['CLAMAV_HOST'],
    optionalEnvVars: ['CLAMAV_PORT', 'CLAMAV_REQUIRED'],
    implemented: true,
  },
  {
    id: 'OPSWAT',
    domain: 'security',
    label: 'OPSWAT MetaDefender',
    summary: 'Optional multi-engine cloud/on-prem malware scanning API for uploaded documents.',
    requiredEnvVars: ['OPSWAT_API_KEY'],
    optionalEnvVars: ['OPSWAT_BASE_URL'],
    implemented: true,
    privacyNote:
      'Review institutional data-retention policy before sending student identity or exam files to a cloud scanner.',
  },
  {
    id: 'DEFENDER',
    domain: 'security',
    label: 'Microsoft Defender',
    summary: 'Endpoint protection layer managed at the server/infrastructure level.',
    requiredEnvVars: [],
    implemented: false,
  },
];

export function createDefaultIntegrationConfig(): IntegrationRegistryConfig {
  return {
    payments: {
      primary: 'DARAJA',
      enabled: ['DARAJA', 'INTASEND', 'PESAPAL'],
      // Payments must never automatically re-initiate a second charge on another gateway.
      automaticFailover: false,
    },
    email: {
      primary: 'RESEND',
      enabled: ['RESEND', 'BREVO', 'SMTP'],
      automaticFailover: true,
    },
    sms: {
      primary: 'INFOBIP',
      enabled: ['INFOBIP', 'TWILIO', 'AFRICASTALKING'],
      automaticFailover: true,
    },
    security: {
      primary: 'CLAMAV',
      enabled: ['CLAMAV', 'OPSWAT'],
      requireMultipleScans: false,
    },
    updatedAt: new Date(0).toISOString(),
  };
}
