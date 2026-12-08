-- Super Admin authenticator-app MFA. Additive only: existing rows get mfaEnabled = false, so nobody is
-- affected until the Super Admin turns it on. Safe to run before the new code is deployed.
ALTER TABLE "SuperAdmin"
  ADD COLUMN IF NOT EXISTS "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "mfaSecretCipher" TEXT,
  ADD COLUMN IF NOT EXISTS "mfaRecoveryHashes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "mfaLastStep" INTEGER;
