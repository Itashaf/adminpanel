import crypto from 'crypto';
import QRCode from 'qrcode';
import prisma from './db';
import { encryptSecret, decryptSecret } from './auth/encryption';
import { hashPassword, verifyPassword } from './auth/password';
import { generateTotpSecret, matchTotp, otpauthUrl, base32Encode } from './auth/totp';

// Authenticator-app second step for the Super Admin sign-in (see superAdminLoginAction). Setup is two
// calls: startMfaSetup stores a new secret but leaves MFA off, and enableMfa switches it on only after
// the person proves their app produces the right code, so a bad scan can never lock them out.
const ISSUER = 'SchoolApp 360';
const RECOVERY_CODE_COUNT = 8;

function newRecoveryCode() {
  const raw = base32Encode(crypto.randomBytes(7)).slice(0, 10); // 10 characters, 50 bits
  return `${raw.slice(0, 5)}-${raw.slice(5)}`;
}

const normalizeRecoveryCode = (text) => String(text || '').replace(/[\s-]/g, '').toUpperCase();

export async function getMfaStatus(superAdminId) {
  const row = await prisma.superAdmin.findUnique({
    where: { id: superAdminId },
    select: { mfaEnabled: true, mfaRecoveryHashes: true },
  });
  if (!row) return null;
  return { enabled: row.mfaEnabled, recoveryCodesLeft: row.mfaRecoveryHashes.length };
}

export async function startMfaSetup(superAdminId) {
  const row = await prisma.superAdmin.findUnique({ where: { id: superAdminId }, select: { email: true, mfaEnabled: true } });
  if (!row) return { error: 'Account not found.' };
  if (row.mfaEnabled) return { error: 'Two-step verification is already on.' };

  const secret = generateTotpSecret();
  await prisma.superAdmin.update({ where: { id: superAdminId }, data: { mfaSecretCipher: encryptSecret(secret) } });
  const url = otpauthUrl({ secret, account: row.email, issuer: ISSUER });
  return { secret, qrDataUrl: await QRCode.toDataURL(url, { margin: 1, width: 220 }) };
}

// Checks one sign-in code against the stored secret. A code that was already used (same or an older
// 30-second step) is refused. Returns true and records the step on success.
async function checkTotp(row, code) {
  if (!row.mfaSecretCipher) return false;
  const step = matchTotp(decryptSecret(row.mfaSecretCipher), code);
  if (step === null) return false;
  if (row.mfaLastStep !== null && step <= row.mfaLastStep) return false;
  // Conditional write: two requests with the same code cannot both win.
  const { count } = await prisma.superAdmin.updateMany({
    where: { id: row.id, OR: [{ mfaLastStep: null }, { mfaLastStep: { lt: step } }] },
    data: { mfaLastStep: step },
  });
  return count === 1;
}

// A recovery code is single use: matching one removes it.
async function checkRecoveryCode(row, code) {
  const wanted = normalizeRecoveryCode(code);
  if (wanted.length !== 10) return false;
  for (const hash of row.mfaRecoveryHashes) {
    if (await verifyPassword(wanted, hash)) {
      const { count } = await prisma.superAdmin.updateMany({
        where: { id: row.id, mfaRecoveryHashes: { has: hash } },
        data: { mfaRecoveryHashes: row.mfaRecoveryHashes.filter((h) => h !== hash) },
      });
      return count === 1;
    }
  }
  return false;
}

export async function enableMfa(superAdminId, code) {
  const row = await prisma.superAdmin.findUnique({ where: { id: superAdminId } });
  if (!row || !row.mfaSecretCipher) return { error: 'Start the setup first.' };
  if (row.mfaEnabled) return { error: 'Two-step verification is already on.' };
  if (!(await checkTotp(row, code))) return { error: 'That code is not right. Check your app and try again.' };

  const recoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, newRecoveryCode);
  const hashes = await Promise.all(recoveryCodes.map((c) => hashPassword(normalizeRecoveryCode(c))));
  await prisma.superAdmin.update({ where: { id: superAdminId }, data: { mfaEnabled: true, mfaRecoveryHashes: hashes } });
  return { recoveryCodes };
}

// Turning it off needs the current password and a valid code, so a stolen open session alone cannot do it.
export async function disableMfa(superAdminId, password, code) {
  const row = await prisma.superAdmin.findUnique({ where: { id: superAdminId } });
  if (!row || !row.mfaEnabled) return { error: 'Two-step verification is not on.' };
  if (!(await verifyPassword(String(password || ''), row.passwordHash))) return { error: 'Password is not right.' };
  if (!(await checkTotp(row, code)) && !(await checkRecoveryCode(row, code))) return { error: 'That code is not right.' };
  await prisma.superAdmin.update({
    where: { id: superAdminId },
    data: { mfaEnabled: false, mfaSecretCipher: null, mfaRecoveryHashes: [], mfaLastStep: null },
  });
  return { success: true };
}

// Used at sign-in, after the password is already verified. Accepts an app code or a recovery code.
export async function verifyLoginCode(superAdminId, code) {
  const row = await prisma.superAdmin.findUnique({ where: { id: superAdminId } });
  if (!row || !row.mfaEnabled) return false;
  return (await checkTotp(row, code)) || (await checkRecoveryCode(row, code));
}
