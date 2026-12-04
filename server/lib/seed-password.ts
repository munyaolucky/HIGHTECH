import { hashPasswordArgon2id, validatePasswordStrength } from './crypto.ts';

export async function createConfiguredSeedPasswordHash(): Promise<string> {
  const password = process.env.SEED_DEFAULT_PASSWORD;

  if (!password) {
    throw new Error(
      'SEED_DEFAULT_PASSWORD must be configured before provisioning accounts.'
    );
  }

  const strengthError = validatePasswordStrength(password);
  if (strengthError) {
    throw new Error(`SEED_DEFAULT_PASSWORD does not meet the password policy: ${strengthError}`);
  }

  return hashPasswordArgon2id(password);
}