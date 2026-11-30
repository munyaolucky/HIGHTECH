import { hashPasswordScrypt } from './crypto.ts';

export function createConfiguredSeedPasswordHash(): string {
  const password = process.env.SEED_DEFAULT_PASSWORD;

  if (!password || password.length < 12) {
    throw new Error(
      'SEED_DEFAULT_PASSWORD must be configured and contain at least 12 characters.'
    );
  }

  return hashPasswordScrypt(password);
}